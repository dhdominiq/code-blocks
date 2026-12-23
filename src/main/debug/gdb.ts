import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { realpathSync } from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import type { Breakpoint, DebugAction, DebugStart, Frame, Variable } from '../../shared/types'
import { PlainPaths } from '../plain'
import { miQuote, parseMi, type MiRecord, type MiValue } from './mi'
import { openTerminal } from './terminal'
import type { DebugHost, Debugger } from './types'

type Tuple = { [k: string]: MiValue }
type Node = { kind: 'var'; name: string } | { kind: 'range'; base: string; count: number }

const win = process.platform === 'win32'
const MAX_ITEMS = 200
const key = (f: string) => (win ? path.resolve(f).toLowerCase() : path.resolve(f))

/** Drives GDB through its machine interface. Used on Windows and Linux. */
export class GdbDebugger implements Debugger {
  private proc!: ChildProcessWithoutNullStreams
  private seq = 0
  private waiting = new Map<number, (r: MiRecord) => void>()
  private nodes: Node[] = []
  private varobjs: string[] = []
  private numbers = new Map<string, string[]>()
  private printers = false
  private running = false
  private ended = false
  private terminal: { path: string; close(): void } | null = null
  private userPause = false
  private marks: DebugStart['breakpoints'] = {}
  private setup = false
  private paths = new PlainPaths()
  /** Folders reached through a link: the real place, and the way the user opened them. */
  private links = new Map<string, string>()

  constructor(private host: DebugHost) {}

  private send(cmd: string): Promise<MiRecord> {
    if (this.ended || !this.proc.stdin.writable) return Promise.reject(new Error('ended'))
    const token = ++this.seq
    return new Promise((ok, fail) => {
      this.waiting.set(token, (r) => (r.cls === 'error' ? fail(new Error(String(r.data.msg ?? 'gdb error'))) : ok(r)))
      this.proc.stdin.write(`${token}${cmd}\n`)
    })
  }
  private quiet = (cmd: string) => this.send(cmd).catch(() => null)

  private learn(dir: string) {
    try {
      const real = realpathSync(dir)
      if (key(real) !== key(dir)) this.links.set(real + path.sep, path.resolve(dir) + path.sep)
    } catch { /* the folder is gone; nothing to translate */ }
  }
  /** GDB names the real folder, but the file is open under the path the user knows. */
  private known(file: string): string {
    for (const [real, dir] of this.links) if (file.startsWith(real)) return dir + file.slice(real.length)
    return file
  }

  async start(o: DebugStart) {
    for (const f of Object.keys(o.breakpoints)) this.learn(path.dirname(f))
    this.learn(o.cwd)
    const { file, env } = await this.paths.tool(this.host.tools.debugger!.path, this.host.env)
    const exe = await this.paths.file(o.exe)
    this.proc = spawn(file, ['--interpreter=mi2', '--quiet', '-nx', '--args', exe, ...o.args], {
      cwd: o.cwd, env: { ...env, LC_ALL: 'C.UTF-8' }, windowsHide: true
    })
    this.proc.on('error', (e) => {
      this.host.emit({ type: 'message', text: e.message })
      this.finish(null)
    })
    this.proc.on('close', () => this.finish(null))
    this.proc.stdin.on('error', () => { /* reported through close */ })
    this.proc.stderr.resume()
    this.proc.stdout.setEncoding('latin1')
    readline.createInterface({ input: this.proc.stdout }).on('line', (l) => this.line(l))

    await this.quiet('-gdb-set mi-async on')
    await this.quiet('-gdb-set print address off')
    await this.quiet('-gdb-set print sevenbit-strings off')
    await this.quiet('-gdb-set charset UTF-8')
    await this.quiet('-gdb-set breakpoint pending on')
    await this.quiet('-gdb-set disable-randomization on')
    await this.quiet('-gdb-set debuginfod enabled off')
    // Stepping into library code confuses beginners, so "step into" skips it.
    await this.quiet('-interpreter-exec console "skip -rfu ^std::"')
    await this.quiet('-interpreter-exec console "skip -rfu ^__gnu_cxx::"')
    if (!process.env.CEPLUS_NO_GDB_PYTHON) {
      this.printers = !!(await this.quiet('-interpreter-exec console "python import gdb"'))
      if (this.printers) await this.quiet('-enable-pretty-printing')
    }
    if (win) await this.quiet('-gdb-set new-console on')
    else {
      this.terminal = openTerminal(this.host, o.cols, o.rows)
      await this.quiet(`-inferior-tty-set ${this.terminal.path}`)
    }

    for (const [file, list] of Object.entries(o.breakpoints)) await this.setBreakpoints(file, list)
    this.marks = o.breakpoints
    this.setup = win || !!process.env.CEPLUS_GDB_SETUP
    if (this.setup || ![...this.numbers.values()].some((n) => n.length)) await this.quiet('-break-insert -t main')
    await this.send('-exec-run')
  }

  private line(l: string) {
    const r = parseMi(l)
    if (!r) return
    if (r.kind === '^' && r.token !== null) {
      const w = this.waiting.get(r.token)
      this.waiting.delete(r.token)
      w?.(r)
    } else if (r.kind === '*' && r.cls === 'running') {
      if (!this.running) this.host.emit({ type: 'running' })
      this.running = true
    } else if (r.kind === '*' && r.cls === 'stopped') void this.stopped(r.data)
  }

  private async stopped(d: Tuple) {
    this.running = false
    const reason = String(d.reason ?? '')
    if (reason.startsWith('exited')) {
      const code = reason === 'exited-signalled' ? null : parseInt(String(d['exit-code'] ?? '0'), 8)
      // Give the last bytes of output a moment to arrive before closing the terminal.
      setTimeout(() => {
        this.finish(code)
        this.proc.stdin.write('-gdb-exit\n')
      }, 80)
      return
    }
    if (this.setup) {
      this.setup = false
      // The new console window starts in an old code page: switch it to UTF-8 for Polish letters.
      for (const f of ['SetConsoleOutputCP', 'SetConsoleCP']) await this.quiet(`-data-evaluate-expression ${miQuote(`((int (*)(unsigned int))${f})(65001)`)}`)
      const at = d.frame as Tuple | undefined
      const own = Object.entries(this.marks).flatMap(([f, l]) => l.map((b) => ({ f, b })))
      const here = own.some(({ f, b }) => !b.condition && b.line === +(at?.line ?? 0) && path.basename(f) === path.basename(String(at?.fullname ?? '')))
      if (reason === 'breakpoint-hit' && own.length && !here) {
        await this.quiet('-exec-continue')
        return
      }
    }
    await this.clearVars()
    const signal = reason === 'signal-received' && !this.userPause ? String(d['signal-name'] ?? '') : undefined
    this.userPause = false
    const frames = await this.frames()
    // After stepping out of main there is nothing useful left to show: run to the end.
    if (!signal && !frames.some((f) => f.file)) {
      await this.quiet('-exec-continue')
      return
    }
    this.host.emit({ type: 'stopped', reason, signal: signal && !['SIGINT', 'SIGTRAP', '0'].includes(signal) ? signal : undefined, frames })
  }

  private async frames(): Promise<Frame[]> {
    const r = await this.quiet('-stack-list-frames 0 60')
    return ((r?.data.stack as Tuple[]) || []).map((f) => ({
      id: +f.level, name: String(f.func ?? '??'),
      file: f.fullname && f.line ? this.known(path.normalize(String(f.fullname))) : null, line: +(f.line ?? 0)
    }))
  }

  async action(a: DebugAction) {
    if (a === 'pause') {
      this.userPause = true
      await this.quiet('-exec-interrupt')
      return
    }
    await this.quiet({ continue: '-exec-continue', next: '-exec-next', stepIn: '-exec-step', stepOut: '-exec-finish' }[a])
  }

  async runTo(file: string, line: number) {
    await this.send(`-break-insert -t ${miQuote(`${file.replace(/\\/g, '/')}:${line}`)}`)
    await this.send('-exec-continue')
  }

  async setBreakpoints(file: string, list: Breakpoint[]) {
    const wasRunning = this.running
    if (wasRunning) await this.quiet('-exec-interrupt')
    const old = this.numbers.get(key(file)) ?? []
    if (old.length) await this.quiet(`-break-delete ${old.join(' ')}`)
    const now: string[] = []
    for (const b of list) {
      const cond = b.condition ? `-c ${miQuote(b.condition)} ` : ''
      const r = await this.quiet(`-break-insert -f ${cond}${miQuote(`${file.replace(/\\/g, '/')}:${b.line}`)}`)
      const n = (r?.data.bkpt as Tuple | undefined)?.number
      if (n) now.push(String(n))
    }
    this.numbers.set(key(file), now)
    if (wasRunning) await this.quiet('-exec-continue')
  }

  private async clearVars() {
    const old = this.varobjs
    this.varobjs = []
    this.nodes = []
    for (const v of old) await this.quiet(`-var-delete ${v}`)
  }

  private ref(n: Node): number {
    this.nodes.push(n)
    return this.nodes.length
  }

  async variables(frame: number): Promise<Variable[]> {
    await this.quiet(`-stack-select-frame ${frame}`)
    const r = await this.quiet('-stack-list-variables --no-values')
    const names = [...new Set(((r?.data.variables as Tuple[]) || []).map((v) => String(v.name)))]
    const out: Variable[] = []
    for (const n of names.slice(0, MAX_ITEMS)) out.push(await this.create(n, n).catch(() => ({ name: n, value: '?', type: '', ref: 0 })))
    return out
  }

  private async plain(expr: string): Promise<string> {
    const r = await this.send(`-data-evaluate-expression ${miQuote(expr)}`)
    return String(r.data.value ?? '')
  }

  private async create(name: string, expr: string): Promise<Variable> {
    const r = await this.send(`-var-create - * ${miQuote(expr)}`)
    const id = String(r.data.name)
    this.varobjs.push(id)
    const type = String(r.data.type ?? '')
    if (!this.printers) {
      const special = await this.container(expr, type).catch(() => null)
      if (special) return { name, type: tidyType(type), ...special }
    }
    const has = +(r.data.numchild ?? 0) > 0 || r.data.has_more === '1' || r.data.dynamic === '1'
    let value = String(r.data.value ?? '')
    // GDB prints a reference to an object as a bare address, so it is asked for the object itself.
    if (has || /^[{[]/.test(value)) value = await this.plain(/&$/.test(type) ? `*&(${expr})` : expr).catch(() => value)
    return { name, value: tidyValue(value), type: tidyType(type), ref: has && !isText(type) ? this.ref({ kind: 'var', name: id }) : 0 }
  }

  /** GDB builds without Python cannot show std::string and std::vector, so it is done here. */
  private async container(expr: string, type: string): Promise<{ value: string; ref: number } | null> {
    const t = type.replace(/^const\s+/, '').replace(/\s*&$/, '')
    const e = `(${expr})`
    if (isText(type)) {
      const len = +(await this.plain(`${e}._M_string_length`))
      if (!len) return { value: '""', ref: 0 }
      const raw = await this.plain(`*${e}._M_dataplus._M_p@${Math.min(len, 500)}`)
      return { value: raw, ref: 0 }
    }
    if (/^std::(__cxx11::)?(vector|__debug::vector)<(?!bool)/.test(t)) {
      const base = `${e}._M_impl._M_start`
      const count = +(await this.plain(`${e}._M_impl._M_finish - ${base}`))
      if (!(count >= 0 && count < 1e9)) return { value: '?', ref: 0 }
      if (!count) return { value: '{}', ref: 0 }
      const shown = Math.min(count, 20)
      const list = []
      for (let i = 0; i < shown; i++) list.push((await this.create('', `${base}[${i}]`)).value)
      return { value: `{${list.join(', ')}${count > shown ? ', ...' : ''}}`, ref: this.ref({ kind: 'range', base, count }) }
    }
    if (/^std::(__cxx11::)?(map|set|multimap|multiset)</.test(t)) {
      const count = +(await this.plain(`${e}._M_t._M_impl._M_node_count`))
      return { value: `{…} (${count})`, ref: 0 }
    }
    return null
  }

  async children(ref: number): Promise<Variable[]> {
    const node = this.nodes[ref - 1]
    if (!node) return []
    if (node.kind === 'range') {
      const out: Variable[] = []
      for (let i = 0; i < Math.min(node.count, MAX_ITEMS); i++) out.push(await this.create(`[${i}]`, `${node.base}[${i}]`))
      return out
    }
    return this.list(node.name)
  }

  private async list(name: string): Promise<Variable[]> {
    const r = await this.quiet(`-var-list-children --all-values ${name} 0 ${MAX_ITEMS}`)
    const out: Variable[] = []
    for (const c of (r?.data.children as Tuple[]) || []) {
      const exp = String(c.exp)
      if (/^(public|private|protected)$/.test(exp) && !c.type) {
        out.push(...(await this.list(String(c.name))))
        continue
      }
      const type = String(c.type ?? '')
      const label = /^\d+$/.test(exp) ? `[${exp}]` : exp
      if (!this.printers && /std::/.test(type)) {
        const path = await this.quiet(`-var-info-path-expression ${c.name}`)
        const full = path?.data.path_expr
        const v = full ? await this.create(label, String(full)).catch(() => null) : null
        if (v) {
          out.push(v)
          continue
        }
      }
      const has = +(c.numchild ?? 0) > 0 || c.dynamic === '1'
      out.push({ name: label, value: tidyValue(String(c.value ?? '')), type: tidyType(type), ref: has && !isText(type) ? this.ref({ kind: 'var', name: String(c.name) }) : 0 })
    }
    return out
  }

  async evaluate(expr: string, frame: number): Promise<Variable> {
    await this.quiet(`-stack-select-frame ${frame}`)
    return this.create(expr, expr)
  }

  private finish(code: number | null) {
    if (this.ended) return
    this.ended = true
    for (const w of this.waiting.values()) w({ token: 0, kind: '^', cls: 'error', data: { msg: 'ended' }, text: '' })
    this.waiting.clear()
    this.terminal?.close()
    void this.paths.close()
    this.host.emit({ type: 'ended', code })
  }

  stop() {
    if (this.ended) return
    const p = this.proc
    p.stdin.write('-interpreter-exec console "kill"\n-gdb-exit\n')
    setTimeout(() => p.exitCode === null && p.kill('SIGKILL'), 600)
    this.finish(null)
  }
}

const isText = (t: string) => /^(const )?std::(__cxx11::)?(basic_string<char|string\b)/.test(t)

export const tidyType = (t: string) =>
  t.replace(/std::__cxx11::/g, 'std::')
    .replace(/std::basic_string<char, std::char_traits<char>, std::allocator<char> ?>/g, 'std::string')
    .replace(/, std::(allocator|less|hash|equal_to|deque)<(?:[^<>]|<(?:[^<>]|<[^<>]*>)*>)*>/g, '')
    .replace(/std::/g, '').replace(/ >/g, '>')

export const tidyValue = (v: string) =>
  v.replace(/^@0x[0-9a-f]+: /, '').replace(/std::(?:__debug::|__cxx11::)?\w+(?:<[^{=]*>)? (?:of length|with) (\d+)(?: elements?)?(?:, capacity \d+)?(?: = )?/g, (_, n) => (n === '0' ? '{}' : ''))
