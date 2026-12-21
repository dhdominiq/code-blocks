import { execFile } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import type { Toolchain } from '../shared/types'
import { bundled, exeName } from './paths'

function capture(file: string, args: string[]): Promise<string | null> {
  return new Promise((done) => {
    execFile(file, args, { timeout: 15000, windowsHide: true, env: { ...process.env, LC_ALL: 'C' } }, (err, out, errOut) =>
      done(err ? null : out + errOut)
    )
  })
}

const isFile = (p: string) => {
  try {
    return statSync(p).isFile()
  } catch {
    return false
  }
}

function which(name: string): string | null {
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (dir && isFile(path.join(dir, exeName(name)))) return path.join(dir, exeName(name))
  }
  return null
}

function windowsFolders(): string[] {
  const env = process.env
  const roots = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs')].filter(Boolean) as string[]
  return [
    ...roots.map((r) => path.join(r, 'CodeBlocks', 'MinGW', 'bin')),
    'C:\\msys64\\ucrt64\\bin', 'C:\\msys64\\mingw64\\bin', 'C:\\mingw64\\bin', 'C:\\MinGW\\bin', 'C:\\TDM-GCC-64\\bin'
  ]
}

/** `custom` may be a compiler executable or the folder that contains one. */
async function inspect(custom: string, source: Toolchain['source']): Promise<Toolchain | null> {
  let dir = custom
  if (isFile(custom)) dir = path.dirname(custom)
  else if (existsSync(path.join(custom, 'bin'))) dir = path.join(custom, 'bin')
  for (const [cxx, cc] of [['g++', 'gcc'], ['clang++', 'clang']]) {
    const cxxPath = path.join(dir, exeName(cxx))
    const ccPath = path.join(dir, exeName(cc))
    if (!isFile(cxxPath) || !isFile(ccPath)) continue
    const text = await capture(cxxPath, ['--version'])
    if (!text) continue
    const kind = /clang/i.test(text) ? 'clang' : 'gcc'
    const version = /(\d+\.\d+(?:\.\d+)?)/.exec(text.split('\n')[0].replace(/\([^)]*\)/g, ''))?.[1] ?? ''
    const ar = [path.join(dir, exeName('ar')), which('ar')].find((p) => p && isFile(p)) || 'ar'
    return {
      ok: true, cc: ccPath, cxx: cxxPath, ar, kind, version, binDir: dir, source,
      debugger: await findDebugger(dir), installHint: '', platform: process.platform
    }
  }
  return null
}

async function findDebugger(dir: string): Promise<Toolchain['debugger']> {
  if (process.platform === 'darwin') {
    const found = (await capture('/usr/bin/xcrun', ['-f', 'lldb-dap']))?.trim()
    return found && isFile(found) ? { kind: 'lldb-dap', path: found } : null
  }
  const gdb = [path.join(dir, exeName('gdb')), which('gdb')].find((p) => p && isFile(p))
  return gdb ? { kind: 'gdb', path: gdb } : null
}

function linuxHint(): string {
  if (which('apt')) return 'sudo apt install g++ gdb'
  if (which('dnf')) return 'sudo dnf install gcc-c++ gdb'
  if (which('pacman')) return 'sudo pacman -S gcc gdb'
  if (which('zypper')) return 'sudo zypper install gcc-c++ gdb'
  return 'g++ gdb'
}

let cache: { key: string; value: Toolchain } | null = null

export async function findToolchain(custom: string, refresh = false): Promise<Toolchain> {
  if (cache && cache.key === custom && !refresh) return cache.value
  const value = await detect(custom)
  cache = { key: custom, value }
  return value
}

async function detect(custom: string): Promise<Toolchain> {
  if (custom) {
    const t = await inspect(custom, 'custom')
    if (t) return t
  }
  if (process.platform === 'win32') {
    const own = await inspect(bundled('mingw'), 'bundled')
    if (own) return own
    for (const d of windowsFolders()) {
      const t = await inspect(d, 'system')
      if (t) return t
    }
  }
  if (process.platform === 'darwin') {
    // /usr/bin/clang++ is a stub that opens an install dialog when the tools are missing.
    if (await capture('/usr/bin/xcode-select', ['-p'])) {
      const real = (await capture('/usr/bin/xcrun', ['-f', 'clang++']))?.trim()
      const t = real ? await inspect('/usr/bin/clang++', 'system') : null
      if (t) return t
    }
  } else {
    const found = which('g++') || which('clang++')
    const t = found ? await inspect(found, 'system') : null
    if (t) return t
  }
  return {
    ok: false, cc: '', cxx: '', ar: '', kind: 'gcc', version: '', binDir: '', source: 'system', debugger: null,
    installHint: process.platform === 'linux' ? linuxHint() : process.platform === 'darwin' ? 'xcode-select --install' : '',
    platform: process.platform
  }
}

/** Environment for child processes: compiler folder first, so its tools and DLLs are found. */
export function toolEnv(t: Toolchain): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env }
  if (process.platform === 'win32' && t.binDir) {
    const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH'
    env[key] = `${t.binDir};${env[key] || ''}`
  }
  return env
}

export function findClangd(): string | null {
  const own = bundled('clangd', 'bin', exeName('clangd'))
  if (isFile(own)) return own
  const sys = which('clangd')
  if (sys) return sys
  if (process.platform === 'linux') {
    try {
      const v = readdirSync('/usr/bin').filter((f) => /^clangd-\d+$/.test(f)).sort().pop()
      if (v) return `/usr/bin/${v}`
    } catch { /* no /usr/bin to look in */ }
  }
  return null
}
