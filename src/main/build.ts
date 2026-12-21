import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { parseDiagnostics, pinpoint, splitArgs } from '../shared/diagnostics'
import {
  isC, isSource,
  type BuildRequest, type BuildResult, type FlagSet, type LogLine, type Project, type Settings, type Target, type Toolchain, type Unit
} from '../shared/types'
import { isCppStd, isStd, isWarn } from './cbp'
import { shipped } from './paths'
import { PlainPaths, plainName } from './plain'
import { toolEnv } from './toolchain'

export interface Context {
  settings: Settings
  tools: Toolchain
  log: (lines: LogLine[]) => void
}

interface Unitary {
  source: string
  object: string
  cc: string
  args: string[]
}

const win = process.platform === 'win32'

export function warningFlags(level: Settings['warnings']): string[] {
  return { off: ['-w'], normal: ['-Wall'], strict: ['-Wall', '-Wextra'] }[level]
}

function sanitizeFlags(ctx: Context): string[] {
  return ctx.settings.sanitize && !win ? ['-fsanitize=address,undefined', '-fno-omit-frame-pointer'] : []
}

/** macOS has no bits/stdc++.h, which many courses and contest solutions use. */
function compatFlags(source: string): string[] {
  return process.platform === 'darwin' && !isC(source) ? ['-idirafter', shipped('compat')] : []
}

const quote = (a: string) => (/[\s"]/.test(a) ? `"${a}"` : a)
export const showCommand = (file: string, args: string[]) =>
  [path.basename(file).replace(/\.exe$/i, ''), ...args].map(quote).join(' ')

/** Expands the $(MACROS) that ordinary project files use. */
export function expand(s: string, p: Project, t: Target): string {
  const vars: Record<string, string> = {
    PROJECT_NAME: p.title, PROJECTNAME: p.title, PROJECT_DIR: p.dir + '/', PROJECTDIR: p.dir + '/', PROJECT_DIRECTORY: p.dir + '/',
    PROJECT_FILENAME: path.basename(p.file), TARGET_NAME: t.name, TARGET_OUTPUT_FILE: t.output, TARGET_OUTPUT_DIR: path.dirname(t.output) + '/',
    TARGET_OUTPUT_BASENAME: path.basename(t.output), TARGET_OBJECT_DIR: t.objDir
  }
  return s.replace(/\$\(([A-Za-z_]+)\)|\$\{([A-Za-z_]+)\}|\$([A-Z_]{4,})/g, (all, a, b, c) => vars[a ?? b ?? c] ?? all)
}

export function outputPath(p: Project, t: Target): string {
  let out = expand(t.output, p, t)
  const base = path.basename(out).replace(/\.(exe|a|lib|dll|so|dylib)$/i, '')
  const dir = path.dirname(out)
  if (t.type === 2) out = path.join(dir, (base.startsWith('lib') ? base : `lib${base}`) + '.a')
  else if (t.type === 3) out = path.join(dir, win ? `${base}.dll` : (base.startsWith('lib') ? base : `lib${base}`) + (process.platform === 'darwin' ? '.dylib' : '.so'))
  else out = path.join(dir, win ? `${base}.exe` : base)
  return path.resolve(p.dir, out)
}

function merged(p: Project, t: Target): FlagSet {
  const x = (list: string[]) => list.map((s) => expand(s, p, t))
  return {
    compiler: x([...p.compiler, ...t.compiler]),
    includeDirs: x([...t.includeDirs, ...p.includeDirs]),
    linker: x([...p.linker, ...t.linker]),
    libs: x([...t.libs, ...p.libs]),
    libDirs: x([...t.libDirs, ...p.libDirs])
  }
}

/** Options such as `sdl2-config --cflags` in backticks are replaced by the command's output. */
async function backticks(list: string[], cwd: string): Promise<string[]> {
  const out: string[] = []
  for (const s of list) {
    const m = /^`(.+)`$/.exec(s.trim())
    if (!m) out.push(...(/^-\S+\s/.test(s) ? splitArgs(s) : [s]))
    else {
      const r = await run(win ? 'cmd.exe' : '/bin/sh', win ? ['/d', '/c', m[1]] : ['-c', m[1]], cwd, process.env)
      out.push(...splitArgs(r.text))
    }
  }
  return out
}

/** Default flags first, so anything the project states explicitly wins. */
export function compileFlags(ctx: Context, source: string, given: string[]): string[] {
  const c = isC(source)
  const own = given.filter((f) => (isCppStd(f) ? !c : isStd(f) ? c || f === '-ansi' : true))
  return [
    ...(own.some(isWarn) ? [] : warningFlags(ctx.settings.warnings)),
    ...(own.some(isStd) ? [] : [`-std=${c ? ctx.settings.cStandard : ctx.settings.cppStandard}`]),
    ...splitArgs(ctx.settings.defines.replace(/[,;]/g, ' ')).map((d) => (d.startsWith('-D') ? d : `-D${d}`)),
    ...splitArgs(ctx.settings.extraFlags),
    ...own,
    ...sanitizeFlags(ctx),
    ...compatFlags(source)
  ]
}

const libArg = (l: string, dir: string) =>
  /[\\/]|\.(a|lib|so|dylib|o)$/i.test(l) ? path.resolve(dir, l) : `-l${l.replace(/^lib(?=.+)/, '')}`

const globalLibs = (ctx: Context, dir: string) => splitArgs(ctx.settings.linkLibs.replace(/[,;]/g, ' ')).map((l) => (l.startsWith('-') ? l : libArg(l, dir)))

let active = new Set<ChildProcess>()
let cancelled = false

export function cancelBuild() {
  cancelled = true
  for (const c of active) c.kill()
}

function run(file: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): Promise<{ code: number; text: string }> {
  return new Promise((done) => {
    // PWD: without it the debug data names the folder behind a link, and breakpoints would not match.
    const child = spawn(file, args, { cwd, env: { ...env, PWD: cwd, LC_ALL: 'C' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    active.add(child)
    const parts: Buffer[] = []
    let size = 0
    const take = (b: Buffer) => {
      if (size < 4_000_000) parts.push(b)
      size += b.length
    }
    child.stdout.on('data', take)
    child.stderr.on('data', take)
    child.on('error', (e) => {
      active.delete(child)
      done({ code: 1, text: String(e.message) })
    })
    child.on('close', (code) => {
      active.delete(child)
      done({ code: code ?? 1, text: Buffer.concat(parts).toString('utf8') })
    })
  })
}

/** Windows keeps a program locked for a moment after it was stopped. */
async function released(exe: string) {
  for (let i = 0; win && i < 20; i++) {
    try {
      await (await fs.open(exe, 'r+')).close()
      return
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return
      await new Promise((r) => setTimeout(r, 100))
    }
  }
}

const mtime = async (f: string) => {
  try {
    return (await fs.stat(f)).mtimeMs
  } catch {
    return 0
  }
}

/** Reads the prerequisites from a make-style .d file. */
export function parseDeps(text: string): string[] {
  const body = text.replace(/\\\r?\n/g, ' ')
  const start = body.search(/:\s/)
  if (start < 0) return []
  return (body.slice(start + 1).match(/(?:\\[ #]|\$\$|[^\s])+/g) || []).map((s) => s.replace(/\\([ #])/g, '$1').replace(/\$\$/g, '$'))
}

async function fresh(u: Unitary, cwd: string): Promise<boolean> {
  const at = await mtime(u.object)
  if (!at) return false
  try {
    const stamp = JSON.parse(await fs.readFile(u.object + '.json', 'utf8')) as { key: string }
    if (stamp.key !== keyOf(u)) return false
    const deps = parseDeps(await fs.readFile(u.object + '.d', 'utf8'))
    if (!deps.length) return false
    const times = await Promise.all(deps.map((d) => mtime(path.resolve(cwd, d))))
    return times.every((t) => t > 0 && t <= at)
  } catch {
    return false
  }
}
const keyOf = (u: Unitary) => createHash('sha1').update(JSON.stringify([u.cc, u.args])).digest('hex')

export function fileObject(source: string): string {
  const id = createHash('sha1').update(source).digest('hex').slice(0, 12)
  return path.join(os.tmpdir(), 'ceplus-ide', id, plainName(path.basename(source) + '.o'))
}
export const fileExe = (source: string) =>
  path.join(path.dirname(source), path.basename(source, path.extname(source)) + (win ? '.exe' : ''))

function projectObject(p: Project, t: Target, u: Unit): string {
  const rel = path.isAbsolute(u.name) || /^[A-Za-z]:/.test(u.name) ? path.basename(u.name) : u.name.replace(/\.\.\//g, '__/')
  // The extension stays when two sources share a name (a.c and a.cpp).
  const stem = rel.replace(/\.[^./]+$/, '')
  const clash = p.units.some((o) => o !== u && o.compile && o.name.replace(/\.[^./]+$/, '') === u.name.replace(/\.[^./]+$/, ''))
  return path.resolve(p.dir, expand(t.objDir, p, t), plainName((clash ? rel : stem) + '.o'))
}

export const unitsOf = (p: Project, t: Target) =>
  p.units.filter((u) => u.compile && isSource(u.name) && (!u.targets.length || u.targets.includes(t.name)))

export async function build(req: BuildRequest, project: Project | null, ctx: Context): Promise<BuildResult> {
  const plain = new PlainPaths()
  try {
    return await buildWith(plain, req, project, ctx)
  } finally {
    await plain.close()
  }
}

async function buildWith(plain: PlainPaths, req: BuildRequest, project: Project | null, ctx: Context): Promise<BuildResult> {
  cancelled = false
  active = new Set()
  const started = Date.now()
  const pl = ctx.settings.lang === 'pl'
  const say = (kind: LogLine['kind'], text: string) => ctx.log([{ kind, text }])
  let text = ''
  const texts = new Map<string, string[]>()
  const linesOf = (f: string) => {
    if (!texts.has(f)) {
      let text = ''
      try { text = readFileSync(f, 'latin1') } catch { /* the message then stays where the compiler put it */ }
      texts.set(f, text.split(/\r?\n/))
    }
    return texts.get(f)!
  }
  const result = (ok: boolean, exe: string | null, cwd: string, args: string[], runnable: boolean): BuildResult => ({
    ok, cancelled, exe, cwd, args, runnable, ms: Date.now() - started,
    diagnostics: parseDiagnostics(text).map((d) => pinpoint({ ...d, file: d.file && path.resolve(cwdOf, d.file) }, linesOf))
  })

  const t = project?.targets.find((x) => x.name === req.target) ?? project?.targets.find((x) => x.name === project.defaultTarget) ?? null
  const cwdOf = project ? project.dir : path.dirname(req.path)
  const env = toolEnv(ctx.tools)

  let units: Unitary[]
  let exe: string
  let link: { file: string; args: string[] } | null
  let runDir = cwdOf
  let runArgs: string[] = []
  let type = 1

  if (project && t) {
    const f = merged(project, t)
    f.compiler = await backticks(f.compiler, project.dir)
    f.linker = await backticks(f.linker, project.dir)
    type = t.type
    const inc = f.includeDirs.map((d) => `-I${d}`)
    const flagsFor = (s: string) => [...compileFlags(ctx, s, f.compiler), ...(t.type === 3 && !win ? ['-fPIC'] : []), ...inc]
    units = unitsOf(project, t).map((u) => ({
      source: u.name,
      object: projectObject(project, t, u),
      cc: isC(u.name) ? ctx.tools.cc : ctx.tools.cxx,
      args: flagsFor(u.name)
    }))
    exe = outputPath(project, t)
    const linked = project.units.filter((u) => u.link)
    const objects = units.filter((u) => linked.some((l) => l.name === u.source)).map((u) => u.object)
    const onlyC = units.every((u) => isC(u.source))
    // Apple's linker no longer accepts -s; stripping is only a size optimisation there.
    const linker = f.linker.filter((x) => !(process.platform === 'darwin' && x === '-s'))
    link = t.type === 4 ? null
      : t.type === 2 ? { file: ctx.tools.ar, args: ['-rcs', exe, ...objects] }
      : {
          file: onlyC ? ctx.tools.cc : ctx.tools.cxx,
          args: [
            ...f.libDirs.map((d) => `-L${d}`), ...(t.type === 3 ? ['-shared'] : []), ...(t.type === 0 && win ? ['-mwindows'] : []),
            '-o', exe, ...objects, ...linker, ...f.libs.map((l) => libArg(l, project.dir)), ...sanitizeFlags(ctx).slice(0, 1),
            ...(onlyC && !win ? ['-lm'] : [])
          ]
        }
    runDir = path.resolve(project.dir, expand(t.workingDir, project, t))
    runArgs = splitArgs(expand(t.args, project, t))
  } else {
    const src = path.basename(req.path)
    const c = isC(src)
    units = [{ source: src, object: fileObject(req.path), cc: c ? ctx.tools.cc : ctx.tools.cxx, args: [...compileFlags(ctx, src, ctx.settings.optimize ? ['-O2'] : []), '-g'] }]
    exe = fileExe(req.path)
    runArgs = splitArgs(ctx.settings.programArgs)
    link = { file: units[0].cc, args: ['-o', exe, units[0].object, ...sanitizeFlags(ctx).slice(0, 1), ...globalLibs(ctx, cwdOf), ...(c && !win ? ['-lm'] : [])] }
  }

  const runnable = type === 0 || type === 1
  const name = project ? `${project.title} (${t!.name})` : path.basename(req.path)

  if (req.mode === 'clean' || req.mode === 'rebuild') {
    const files = [...units.flatMap((u) => [u.object, u.object + '.d', u.object + '.json']), exe]
    await Promise.all(files.map((f) => fs.rm(f, { force: true })))
    say('info', pl ? `Wyczyszczono: ${name}` : `Cleaned: ${name}`)
    if (req.mode === 'clean') return result(true, null, runDir, runArgs, false)
  }

  if (req.mode === 'compile' && req.source) {
    units = units.filter((u) => path.resolve(cwdOf, u.source) === path.resolve(req.source!))
    link = null
  }
  if (!units.length && type !== 4) {
    say('fail', pl ? 'Brak plików .c lub .cpp do skompilowania.' : 'There are no .c or .cpp files to compile.')
    return result(false, null, runDir, runArgs, false)
  }

  say('info', pl ? `Kompilacja: ${name}` : `Building: ${name}`)
  const shell = async (cmds: string[]) => {
    for (const c of cmds) {
      if (cancelled) return false
      const cmd = expand(c, project!, t!)
      say('cmd', cmd)
      const r = await run(win ? 'cmd.exe' : '/bin/sh', win ? ['/d', '/s', '/c', cmd] : ['-c', cmd], cwdOf, env)
      if (r.text.trim()) say('out', r.text.trimEnd())
      if (r.code) return false
    }
    return true
  }
  const full = req.mode !== 'compile' && !!project
  let ok = full ? await shell([...project!.before, ...t!.before]) : true
  let compiled = 0

  if (ok) {
    const queue = [...units]
    const worker = async () => {
      for (let u = queue.shift(); u && !cancelled; u = queue.shift()) {
        if (req.mode !== 'compile' && (await fresh(u, cwdOf))) continue
        await fs.mkdir(path.dirname(u.object), { recursive: true })
        const args = [...u.args, '-c', u.source, '-o', u.object]
        const cc = await plain.tool(u.cc, env)
        const object = await plain.output(u.object)
        const r = await run(cc.file, [...cc.extra, ...u.args, '-c', u.source, '-o', object.path, '-MMD', '-MF', object.path + '.d'], cwdOf, cc.env)
        r.text = plain.restore(r.text)
        if (cancelled) return
        compiled++
        say('cmd', showCommand(u.cc, args))
        if (r.text.trim()) say('out', r.text.trimEnd())
        text += r.text + '\n'
        // Files with warnings are recompiled next time so that the warnings do not silently vanish.
        if (r.code) ok = false
        if (r.code || r.text.trim()) await fs.rm(u.object + '.json', { force: true })
        else await fs.writeFile(u.object + '.json', JSON.stringify({ key: keyOf(u) }))
      }
    }
    await Promise.all(Array.from({ length: Math.min(units.length, Math.max(1, os.cpus().length - 1)) }, worker))
  }

  if (ok && !cancelled && link) {
    const key = createHash('sha1').update(JSON.stringify(link)).digest('hex')
    const stamp = units.length ? units[0].object + '.link' : ''
    const same = stamp && (await fs.readFile(stamp, 'utf8').catch(() => '')) === key
    if (compiled || !same || !existsSync(exe)) {
      await fs.mkdir(path.dirname(exe), { recursive: true })
      if (type === 2) await fs.rm(exe, { force: true })
      const ld = await plain.tool(link.file, env)
      const out = await plain.output(exe)
      await released(exe)
      const args = await plain.args(link.args.filter((a) => a !== exe))
      args.splice(link.args.indexOf(exe), 0, out.path)
      const r = await run(ld.file, [...(type === 2 ? [] : ld.extra), ...args], cwdOf, ld.env)
      r.text = plain.restore(r.text)
      if (!r.code) {
        await out.finish().catch(() => {
          // The old program is still running.
          r.code = 1
          r.text += `ld: cannot open output file ${exe}: Permission denied\n`
        })
      }
      say('cmd', showCommand(link.file, link.args))
      if (r.text.trim()) say('out', r.text.trimEnd())
      text += r.text
      ok = r.code === 0
      if (ok && stamp) await fs.writeFile(stamp, key)
    } else if (!compiled) say('info', pl ? 'Program jest aktualny.' : 'The program is up to date.')
  }
  if (ok && !cancelled && full) ok = await shell([...t!.after, ...project!.after])
  if (cancelled) ok = false

  const res = result(ok, ok && link ? exe : null, runDir, runArgs, runnable && !!link)
  const errors = res.diagnostics.filter((d) => d.severity === 'error').length
  const warns = res.diagnostics.filter((d) => d.severity === 'warning').length
  const secs = (res.ms / 1000).toFixed(1)
  if (cancelled) say('fail', pl ? 'Przerwano.' : 'Cancelled.')
  else if (ok) say('ok', pl ? `Gotowe w ${secs} s. Błędy: 0, ostrzeżenia: ${warns}.` : `Done in ${secs} s. Errors: 0, warnings: ${warns}.`)
  else say('fail', pl ? `Nie udało się. Błędy: ${Math.max(errors, 1)}, ostrzeżenia: ${warns}.` : `Failed. Errors: ${Math.max(errors, 1)}, warnings: ${warns}.`)
  return res
}

/** Compile commands for the language server, so live hints match the real build. */
export function compileCommand(ctx: Context, source: string, project: Project | null, target: string): string[] {
  const t = project?.targets.find((x) => x.name === target) ?? project?.targets[0]
  const c = isC(source)
  const f = project && t ? merged(project, t) : null
  const flags = compileFlags(ctx, c ? 'x.c' : 'x.cpp', f ? f.compiler.filter((x) => !x.startsWith('`')) : [])
    .filter((x) => !x.startsWith('-fsanitize'))
  return [
    c ? ctx.tools.cc : ctx.tools.cxx, ...flags, ...(f ? f.includeDirs.map((d) => `-I${path.resolve(project!.dir, d)}`) : []),
    ...(isSource(source) ? [] : ['-x', 'c++-header']), '-c', source
  ]
}
