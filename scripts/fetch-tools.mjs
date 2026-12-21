// Downloads the tools bundled with the app into vendor/<platform>-<arch>. Versions and checksums
// are pinned: a changed download stops the build instead of ending up in an installer.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const platform = process.argv[2] ?? process.platform
const arch = process.argv[3] ?? process.arch
const CLANGD = '23.1.0'
const DEVKIT = '2.12.1'
const clangd = (name, sha256) => ({ url: `https://github.com/clangd/clangd/releases/download/${CLANGD}/clangd-${name}-${CLANGD}.zip`, sha256 })
const FILES = {
  clangd: {
    'win32-x64': clangd('windows', '23412a240756a162e7b98a282f36aa2a23a88db5ce16a0cbc4fef7253768c810'),
    'linux-x64': clangd('linux', 'e53b1a96196095faedb7642cf64964f7fb9ad4a0c1f00dd2c172a3d9dcbafdfd'),
    'darwin-x64': clangd('mac', '1082e6638223b785ca2daf0939f13afcd0bb95c84ee9a4bbaff4745365159253'),
    'darwin-arm64': clangd('mac', '1082e6638223b785ca2daf0939f13afcd0bb95c84ee9a4bbaff4745365159253')
  },
  mingw: {
    'win32-x64': {
      url: `https://github.com/skeeto/w64devkit/releases/download/v${DEVKIT}/w64devkit-x64-${DEVKIT}.7z.exe`,
      sha256: '4b83a2d99084cd47a63d7845cfcf6cb21423a2b941ef59f7b17d152d82e3333a'
    }
  }
}

const id = `${platform}-${arch}`
const out = path.resolve('vendor', id)
const tmp = path.resolve('vendor', '.tmp')

async function download({ url, sha256 }) {
  const file = path.join(tmp, path.basename(url))
  if (!fs.existsSync(file)) {
    console.log('download', url)
    const r = await fetch(url)
    if (!r.ok) throw new Error(`${r.status} ${url}`)
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  }
  const got = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  if (got !== sha256) {
    fs.rmSync(file)
    throw new Error(`checksum mismatch for ${url}: ${got}`)
  }
  return file
}
function unzip(file, to) {
  fs.mkdirSync(to, { recursive: true })
  if (process.platform === 'linux') execFileSync('unzip', ['-q', '-o', file, '-d', to])
  else execFileSync(process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar', ['-xf', file, '-C', to])
}

fs.mkdirSync(tmp, { recursive: true })
fs.mkdirSync(out, { recursive: true })

const server = FILES.clangd[id]
if (!server) console.log(`no bundled clangd for ${id}; the system one is used when installed`)
else {
  const dir = path.join(tmp, `clangd-${platform}`)
  unzip(await download(server), dir)
  const root = path.join(dir, `clangd_${CLANGD}`)
  const to = path.join(out, 'clangd')
  const exe = platform === 'win32' ? 'clangd.exe' : 'clangd'
  fs.rmSync(to, { recursive: true, force: true })
  fs.mkdirSync(path.join(to, 'bin'), { recursive: true })
  if (platform === 'darwin') execFileSync('lipo', [path.join(root, 'bin', exe), '-thin', arch === 'x64' ? 'x86_64' : 'arm64', '-output', path.join(to, 'bin', exe)])
  else fs.copyFileSync(path.join(root, 'bin', exe), path.join(to, 'bin', exe))
  if (platform !== 'win32') fs.chmodSync(path.join(to, 'bin', exe), 0o755)
  fs.copyFileSync(path.join(root, 'LICENSE.TXT'), path.join(to, 'LICENSE.TXT'))
  // Only the compiler's own headers are needed; the sanitizer libraries take 200 MB.
  for (const v of fs.readdirSync(path.join(root, 'lib', 'clang')))
    fs.cpSync(path.join(root, 'lib', 'clang', v, 'include'), path.join(to, 'lib', 'clang', v, 'include'), { recursive: true })
}

const gcc = FILES.mingw[id]
if (gcc) {
  const file = await download(gcc)
  const dir = path.join(tmp, 'devkit')
  fs.rmSync(dir, { recursive: true, force: true })
  // The self-extracting archive only runs on Windows; elsewhere 7-Zip can open it.
  if (process.platform === 'win32') execFileSync(file, ['-y', `-o${dir}`])
  else execFileSync('7z', ['x', '-y', `-o${dir}`, file], { stdio: 'ignore' })
  fs.rmSync(path.join(out, 'mingw'), { recursive: true, force: true })
  fs.renameSync(path.join(dir, 'w64devkit'), path.join(out, 'mingw'))
}
console.log('ready:', out, fs.readdirSync(out).join(', '))
