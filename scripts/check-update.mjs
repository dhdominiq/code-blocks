// Lets an older copy of the finished program update itself to the installer in dist/, as a user would.
// node scripts/check-update.mjs <empty folder>
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const dir = path.resolve(process.argv[2])
fs.mkdirSync(dir, { recursive: true })
assert.equal(fs.readdirSync(dir).length, 0, 'the folder must be empty')
const os = process.platform
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const older = version.replace(/^\d/, '0')
const file = { darwin: 'CePlus-mac-arm64.dmg', win32: 'CePlus-windows-setup.exe', linux: 'CePlus-linux-x86_64.AppImage' }[os]
const home = path.join(dir, 'home')
fs.mkdirSync(path.join(home, 'work'), { recursive: true })
fs.writeFileSync(path.join(home, 'settings.json'), JSON.stringify({ lang: 'pl', tourDone: true, startScreen: 'last', workFolder: path.join(home, 'work') }))
const begin = Date.now()
const say = (text) => console.log(`${Math.round((Date.now() - begin) / 1000)} s: ${text}`)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex')
async function until(what, f, seconds = 120) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) if (await f()) return
  throw new Error(`not in time: ${what}`)
}

/* The same program with a lower number: equal length, so the archive stays valid. */
const age = (asar) => fs.writeFileSync(asar, Buffer.from(fs.readFileSync(asar, 'latin1').replaceAll(version, older), 'latin1'))
let target, exe, state
if (os === 'darwin') {
  target = path.join(dir, 'CePlus.app')
  execFileSync('ditto', [fs.readdirSync('dist').filter((d) => /^mac/.test(d)).map((d) => `dist/${d}/CePlus.app`).find(fs.existsSync), target])
  age(path.join(target, 'Contents/Resources/app.asar'))
  execFileSync('codesign', ['-s', '-', '--force', '--deep', target])
  exe = path.join(target, 'Contents/MacOS/CePlus')
  state = () => sha(path.join(target, 'Contents/Resources/app.asar'))
} else if (os === 'win32') {
  target = path.join(dir, 'CePlus')
  execFileSync(path.resolve('dist', file), ['/S', `/D=${target}`])
  exe = path.join(target, 'CePlus.exe')
  await until('the first installation', () => fs.existsSync(path.join(target, 'Uninstall CePlus.exe')))
  await sleep(3000)
  age(path.join(target, 'resources/app.asar'))
  state = () => { try { return sha(path.join(target, 'resources/app.asar')) } catch { return '' } }
} else {
  target = path.join(dir, 'CePlus.AppImage')
  fs.writeFileSync(target, 'old')
  execFileSync(path.resolve('dist', file), ['--appimage-extract'], { cwd: dir, stdio: 'ignore' })
  age(path.join(dir, 'squashfs-root/resources/app.asar'))
  exe = path.join(dir, 'squashfs-root/ceplus')
  state = () => sha(target)
}
const before = state()

let damaged = true
const server = http.createServer((q, r) => {
  if (q.url === '/latest') return r.writeHead(302, { location: `/tag/v${version}` }).end()
  if (q.url === `/download/v${version}/${file}.sha256`) return r.end(damaged ? `${'0'.repeat(64)}  ${file}\n` : fs.readFileSync(path.join('dist', `${file}.sha256`)))
  if (q.url !== `/download/v${version}/${file}`) return r.writeHead(404).end()
  r.writeHead(200, { 'content-length': fs.statSync(path.join('dist', file)).size })
  fs.createReadStream(path.join('dist', file)).pipe(r)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const env = { CEPLUS_USER_DATA: home, CEPLUS_UPDATES: `http://127.0.0.1:${server.address().port}/latest` }
const args = ['--remote-debugging-port=9377', ...(os === 'linux' ? ['--no-sandbox'] : [])]
// On a Mac started like from the Finder, so that the system judges the program itself and not this script.
async function launch() {
  if (os === 'darwin') execFileSync('open', ['-n', ...Object.entries(env).flatMap(([k, v]) => ['--env', `${k}=${v}`]), target, '--args', ...args])
  else spawn(exe, args, { env: { ...process.env, ...env, ...(os === 'linux' ? { APPIMAGE: target } : {}) }, detached: true, stdio: 'ignore' }).unref()
  let browser
  await until('the window', async () => (browser = await chromium.connectOverCDP('http://127.0.0.1:9377').catch(() => null)), 60)
  let page
  await until('the page', () => (page = browser.contexts()[0]?.pages()[0]), 30)
  await page.locator('.status .update').waitFor({ timeout: 30000 })
  return page
}

const running = () => {
  try {
    if (os === 'win32') return execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process CePlus -ErrorAction SilentlyContinue | Where-Object Path -eq '${exe}').Id`], { encoding: 'utf8' }).split(/\s+/).filter(Boolean)
    const ours = (args) => (os === 'darwin' ? args.normalize().startsWith(exe.normalize()) : /\/ceplus( |$)/.test(args) || args.startsWith(target))
    return execFileSync('ps', ['-axww', '-o', 'pid=,args='], { encoding: 'utf8', env: { ...process.env, LC_ALL: os === 'darwin' ? 'en_US.UTF-8' : 'C.UTF-8' } })
      .split('\n').map((l) => /^\s*(\d+) (.*)/.exec(l)).filter((m) => m && ours(m[2])).map((m) => m[1])
  } catch { return [] }
}
try {
  let page = await launch()
  say('old version open')
  const button = page.locator('.status .update')
  assert.equal(await button.innerText(), `Zainstaluj wersję ${version}`)

  await button.click()
  await page.locator('.toast.error').waitFor({ timeout: 90000 })
  assert.equal(state(), before, 'a damaged file changes nothing')
  say('damaged download refused, old version still works')

  damaged = false
  if (os === 'win32') {
    // A file held by another program: the installer has to give up and start the old version again.
    const held = path.join(target, 'resources/mingw/bin/gdb.exe')
    const holder = spawn('powershell', ['-NoProfile', '-Command', `$f = [IO.File]::Open('${held}', 'Open', 'Read', 'None'); 'held'; Start-Sleep 600`])
    await new Promise((r) => holder.stdout.once('data', r))
    const first = running()
    await button.click()
    await until('the end of the program', () => !first.some((p) => running().includes(p)))
    await until('the old program again', () => running().length, 240)
    holder.kill()
    assert.equal(state(), before, 'a busy file changes nothing')
    say('busy file: the old version is back')
    for (const p of running()) try { process.kill(Number(p)) } catch { /* already gone */ }
    await until('the end of the old program', () => !running().length)
    await sleep(2000)
    page = await launch()
  }
  const old = running()
  assert.ok(old.length)
  await page.locator('.status .update').click()
  await until('the end of the old program', () => !old.some((p) => running().includes(p)))
  say('old version closed')
  // The Windows installer first removes the old version, file by file; what it is doing shows when it gets stuck.
  let told = 0
  await until('the new files', () => {
    if (os === 'win32' && Date.now() - told > 15000) {
      told = Date.now()
      const busy = execFileSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process | Where-Object { $_.Path -match 'CePlus|nst|nsu|~ns|old-uninstaller' } | ForEach-Object { $_.CommandLine }"], { encoding: 'utf8' }).trim()
      say(`${fs.existsSync(target) ? fs.readdirSync(target, { recursive: true }).length : 'no'} files; ${busy.replace(/\s*\n\s*/g, ' | ')}`)
    }
    const now = state()
    return now && now !== before
  }, 300)
  await until('the restart', () => running().length)
  say('new version started')
  await sleep(6000)
  assert.ok(running().length, 'the new program keeps running')
  if (os === 'darwin') {
    execFileSync('codesign', ['--verify', '--deep', '--strict', target])
    assert.ok(!fs.readFileSync(path.join(target, 'Contents/Resources/app.asar'), 'latin1').includes(`"version": "${older}"`))
  }
  if (os === 'linux') assert.equal(state(), sha(path.join('dist', file)))
  if (os !== 'win32') assert.deepEqual(fs.readdirSync(dir).filter((f) => f.startsWith('.')), [], 'nothing is left behind')
  say(`updated from ${older} to ${version} and started again`)
} catch (e) {
  console.error('running:', running(), 'folder:', fs.readdirSync(dir))
  throw e
} finally {
  server.close()
  for (const p of running()) try { process.kill(Number(p)) } catch { /* already gone */ }
}
process.exit(0)
