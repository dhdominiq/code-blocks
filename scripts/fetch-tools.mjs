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

const KEEP = /^((x86_64-w64-mingw32-)?(g\+\+|gcc|c\+\+|cc|cpp|gcc-[\d.]+|gcc-(ar|nm|ranlib)|as|ld|ld\.bfd|ar|nm|ranlib|strip|objdump|objcopy|windres|dlltool|addr2line|c\+\+filt|size|strings|readelf|gcov|gprof)|gdb|make|mingw32-make|debugbreak)\.exe$/i

/** Removes what a C/C++ student never uses: Fortran, CMake, Vim, 32-bit libraries, Unix commands. */
function trim(root) {
  const drop = (...p) => fs.rmSync(path.join(root, ...p), { recursive: true, force: true })
  for (const f of fs.readdirSync(path.join(root, 'bin'))) if (/\.exe$/i.test(f) && !KEEP.test(f)) drop('bin', f)
  drop('lib32')
  drop('w64devkit.exe')
  drop('w64devkit.ini')
  for (const d of fs.readdirSync(path.join(root, 'share'))) if (/^(vim|nsis|man|cmake.*|info|doc)$/i.test(d)) drop('share', d)
  const exec = path.join(root, 'libexec', 'gcc', 'x86_64-w64-mingw32')
  for (const v of fs.readdirSync(exec)) fs.rmSync(path.join(exec, v, 'f951.exe'), { force: true })
}

const MANIFEST = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <application><windowsSettings>
    <activeCodePage xmlns="http://schemas.microsoft.com/SMI/2019/WindowsSettings">UTF-8</activeCodePage>
  </windowsSettings></application>
</assembly>
`
/**
 * GCC itself declares UTF-8 support, but its assembler, linker and GDB do not, so they fail in
 * folders with letters outside the system code page. Windows reads this declaration only from
 * inside a program, so it is added there; the changed files lose their author's signature.
 */
async function utf8(root) {
  const { NtExecutable, NtExecutableResource } = await import('resedit')
  const done = []
  for (const rel of fs.readdirSync(root, { recursive: true })) {
    if (!/\.exe$/i.test(rel)) continue
    const file = path.join(root, rel)
    const data = fs.readFileSync(file)
    if (data.includes('<assembly')) continue
    const exe = NtExecutable.from(data, { ignoreCert: true })
    const res = NtExecutableResource.from(exe)
    res.entries.push({ type: 24, id: 1, lang: 1033, codepage: 0, bin: new TextEncoder().encode(MANIFEST).buffer })
    res.outputResource(exe)
    fs.writeFileSync(file, Buffer.from(exe.generate()))
    done.push(path.basename(rel))
  }
  console.log('UTF-8 declared in', done.length, 'programs')
  for (const f of ['as.exe', 'ld.exe', 'gdb.exe']) if (!done.includes(f)) throw new Error(`unexpected toolkit layout: ${f}`)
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
  // The self-extracting archive only runs on Windows. The tar on macOS can open it too; Linux needs 7-Zip.
  if (process.platform === 'win32') execFileSync(file, ['-y', `-o${dir}`])
  else if (process.platform === 'darwin') {
    fs.mkdirSync(dir)
    execFileSync('tar', ['-xf', file, '-C', dir])
  } else execFileSync('7z', ['x', '-y', `-o${dir}`, file], { stdio: 'ignore' })
  fs.rmSync(path.join(out, 'mingw'), { recursive: true, force: true })
  fs.renameSync(path.join(dir, 'w64devkit'), path.join(out, 'mingw'))
  trim(path.join(out, 'mingw'))
  await utf8(path.join(out, 'mingw'))
}
console.log('ready:', out, fs.readdirSync(out).join(', '))
