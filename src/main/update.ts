import { app, net } from 'electron'
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
// The ordinary fs of Electron sees app.asar as a folder and cannot delete or move a whole program.
import { createWriteStream, existsSync, promises as fs, renameSync } from 'original-fs'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)
const RELEASES = 'https://github.com/dhdominiq/code-blocks/releases'
// A test run asks only an address of its own.
export const latest = () => process.env.CEPLUS_UPDATES ?? (process.env.CEPLUS_USER_DATA ? '' : `${RELEASES}/latest`)

const folder = () => path.join(app.getPath('userData'), 'update')
/** What a new version replaces: the .app, the AppImage or the folder with an installed program. */
interface Copy { target: string; file: string }
let staged: { version: string; apply: () => void } | null = null

/** Null for copies that cannot replace themselves: a .deb, the unpacked ZIP, a folder of the administrator, a program started from the .dmg. */
async function thisCopy(): Promise<Copy | null> {
  if (!app.isPackaged) return null
  const exe = app.getPath('exe')
  let copy: Copy | null = null
  if (process.platform === 'darwin') {
    const target = path.resolve(exe, '../../..')
    if (process.arch === 'arm64' && target.endsWith('.app') && !/^\/Volumes\/|\/AppTranslocation\//.test(target)) copy = { target, file: 'CePlus-mac-arm64.dmg' }
  } else if (process.platform === 'win32') {
    if (existsSync(path.join(path.dirname(exe), 'Uninstall CePlus.exe'))) copy = { target: path.dirname(exe), file: 'CePlus-windows-setup.exe' }
  } else if (process.env.APPIMAGE) copy = { target: process.env.APPIMAGE, file: 'CePlus-linux-x86_64.AppImage' }
  if (!copy) return null
  try {
    await fs.rmdir(await fs.mkdtemp(path.join(process.platform === 'win32' ? copy.target : path.dirname(copy.target), '.ceplus-')))
    return copy
  } catch { return null }
}
const beside = (target: string, what: string) => path.join(path.dirname(target), `.CePlus-${what}${path.extname(target)}`)

/** Leftovers of an earlier update. The old program is deleted only here, by a new one that started. */
export async function cleanUp() {
  const copy = await thisCopy()
  const left = [folder(), ...(copy && process.platform !== 'win32' ? [beside(copy.target, 'new'), beside(copy.target, 'old')] : [])]
  for (const p of left) await fs.rm(p, { recursive: true, force: true }).catch(() => null)
}

async function download(url: string, to: string, progress: (percent: number) => void): Promise<string> {
  const stop = new AbortController()
  let timer = setTimeout(() => stop.abort(), 30000)
  try {
    const r = await net.fetch(url, { signal: stop.signal, credentials: 'omit', cache: 'no-store' })
    if (!r.ok || !r.body) throw new Error(`download: ${r.status}`)
    const total = Number(r.headers.get('content-length'))
    const hash = createHash('sha256')
    let size = 0
    let shown = -1
    await pipeline(Readable.fromWeb(r.body as never), new Transform({
      transform(part: Buffer, _enc, next) {
        clearTimeout(timer)
        timer = setTimeout(() => stop.abort(), 30000)
        hash.update(part)
        size += part.length
        const percent = total ? Math.min(99, Math.floor((size / total) * 100)) : 0
        if (percent !== shown) progress((shown = percent))
        next(null, part)
      }
    }), createWriteStream(to), { signal: stop.signal })
    return hash.digest('hex')
  } finally { clearTimeout(timer) }
}

/** Downloads and checks the new version; the program in use is not touched yet. False: this copy has to be updated by hand. */
export async function prepare(version: string, progress: (percent: number) => void): Promise<boolean> {
  if (!/^\d+(\.\d+)*$/.test(version) || !latest()) throw new Error('version')
  if (staged?.version === version) return true
  const copy = await thisCopy()
  if (!copy) return false
  await cleanUp()
  await fs.mkdir(folder(), { recursive: true })
  const from = `${latest().replace(/\/latest$/, '')}/download/v${version}`
  const file = path.join(folder(), copy.file)
  await download(`${from}/${copy.file}.sha256`, `${file}.sha256`, () => {})
  const sum = (await fs.readFile(`${file}.sha256`, 'utf8')).split(' ')[0]
  if (!/^[0-9a-f]{64}$/.test(sum) || (await download(`${from}/${copy.file}`, file, progress)) !== sum) throw new Error('the file is damaged')

  if (process.platform === 'win32') {
    // The installer replaces the files itself once this program has ended. Its own restart is not used: it does not
    // always work after a silent installation. The command line waits for it and starts whichever version is there.
    const command = `"start "" /wait "${file}" /S --updated & start "" "${app.getPath('exe')}""`
    staged = { version, apply: () => app.once('quit', () => spawn('cmd.exe', ['/d', '/s', '/c', command], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref()) }
    return true
  }
  const fresh = beside(copy.target, 'new')
  if (process.platform === 'darwin') await unpackDmg(file, fresh, version)
  else {
    await fs.copyFile(file, fresh)
    await fs.chmod(fresh, 0o755)
  }
  staged = {
    version,
    apply() {
      const old = beside(copy.target, 'old')
      renameSync(copy.target, old)
      try { renameSync(fresh, copy.target) } catch (e) {
        renameSync(old, copy.target)
        staged = null
        throw e
      }
      app.once('quit', () => restart(copy.target))
    }
  }
  return true
}

async function unpackDmg(dmg: string, to: string, version: string) {
  const disk = path.join(folder(), 'disk')
  await fs.mkdir(disk)
  await run('/usr/bin/hdiutil', ['attach', dmg, '-nobrowse', '-readonly', '-noautoopen', '-mountpoint', disk])
  try { await run('/usr/bin/ditto', [path.join(disk, 'CePlus.app'), to]) } finally {
    await run('/usr/bin/hdiutil', ['detach', disk, '-force']).catch(() => null)
  }
  await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', to])
  const read = async (key: string) => (await run('/usr/libexec/PlistBuddy', ['-c', `Print ${key}`, path.join(to, 'Contents/Info.plist')])).stdout.trim()
  if ((await read('CFBundleIdentifier')) !== 'org.ceplus.ide' || (await read('CFBundleShortVersionString')) !== version) throw new Error('not the expected program')
}

/** The new program must not start before this one has ended, or it would only wake this one up. */
function restart(target: string) {
  const env = { ...process.env }
  for (const k of ['APPIMAGE', 'APPDIR', 'ARGV0', 'OWD']) delete env[k]
  const kept = ['CEPLUS_USER_DATA', 'CEPLUS_UPDATES'].filter((k) => env[k]).flatMap((k) => ['--env', `${k}=${env[k]}`])
  const start = process.platform === 'darwin' ? ['/usr/bin/open', ...kept, target] : [target, ...process.argv.filter((a) => a === '--no-sandbox')]
  spawn('/bin/sh', ['-c', 'while kill -0 "$0" 2>/dev/null; do sleep 0.2; done; exec "$@"', String(process.pid), ...start], { detached: true, stdio: 'ignore', env }).unref()
}

/** Called just before the window closes. Throws, with the old program back in place, when it cannot be replaced. */
export const apply = () => staged?.apply()
