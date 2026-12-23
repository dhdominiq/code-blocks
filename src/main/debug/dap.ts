import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import path from 'node:path'
import type { Breakpoint, DebugAction, DebugStart, Frame, Variable } from '../../shared/types'
import { openTerminal } from './terminal'
import type { DebugHost, Debugger } from './types'

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Talks the Debug Adapter Protocol to lldb-dap, which ships with Apple's command line tools.
 * The program is launched directly: lldb-dap's "run in terminal" mode needs to attach to a
 * process, which macOS often refuses.
 */
export class DapDebugger implements Debugger {
  private proc!: ChildProcessWithoutNullStreams
  private seq = 0
  private waiting = new Map<number, { ok(v: any): void; fail(e: Error): void }>()
  private terminal: { path: string; close(): void } | null = null
  private thread = 0
  private ended = false
  private exitCode: number | null = null
  private wanted: Record<string, Breakpoint[]> = {}
  private temporary: { file: string; line: number } | null = null
  private entry = false
  private configured!: () => void

  constructor(private host: DebugHost) {}

  private request(command: string, args: object = {}): Promise<any> {
    if (this.ended) return Promise.reject(new Error('ended'))
    const seq = ++this.seq
    return new Promise((ok, fail) => {
      this.waiting.set(seq, { ok, fail })
      this.write({ seq, type: 'request', command, arguments: args })
    })
  }
  private write(m: object) {
    const b = Buffer.from(JSON.stringify(m))
    this.proc.stdin.write(`Content-Length: ${b.length}\r\n\r\n`)
    this.proc.stdin.write(b)
  }

  async start(o: DebugStart) {
    this.wanted = structuredClone(o.breakpoints)
    this.proc = spawn(this.host.tools.debugger!.path, [], { cwd: o.cwd, env: this.host.env })
    this.proc.stderr.resume()
    this.proc.stdin.on('error', () => { /* reported through close */ })
    this.proc.on('error', (e) => {
      this.host.emit({ type: 'message', text: e.message })
      this.finish()
    })
    this.proc.on('close', () => this.finish())
    let buf = Buffer.alloc(0)
    this.proc.stdout.on('data', (c: Buffer) => {
      buf = Buffer.concat([buf, c])
      for (;;) {
        const head = buf.indexOf('\r\n\r\n')
        if (head < 0) return
        const len = Number(/Content-Length: (\d+)/i.exec(buf.toString('latin1', 0, head))?.[1])
        if (buf.length < head + 4 + len) return
        const msg = JSON.parse(buf.toString('utf8', head + 4, head + 4 + len))
        buf = buf.subarray(head + 4 + len)
        void this.message(msg)
      }
    })
    const ready = new Promise<void>((r) => (this.configured = r))
    await this.request('initialize', {
      clientID: 'ceplus', adapterID: 'lldb-dap', pathFormat: 'path', linesStartAt1: true, columnsStartAt1: true,
      supportsVariableType: true
    })
    this.terminal = openTerminal(this.host, o.cols, o.rows)
    const tty = this.terminal.path
    const launched = this.request('launch', {
      program: o.exe, args: o.args, cwd: o.cwd, stopOnEntry: false,
      initCommands: [`settings set target.input-path ${tty}`, `settings set target.output-path ${tty}`, `settings set target.error-path ${tty}`,
        'settings set target.process.thread.step-avoid-regexp ^std::', 'settings set target.max-children-count 200']
    })
    launched.catch(() => { /* awaited below */ })
    await Promise.race([ready, launched.then(() => ready)])
    this.entry = !Object.values(this.wanted).some((l) => l.length)
    if (this.entry) await this.request('setFunctionBreakpoints', { breakpoints: [{ name: 'main' }] })
    for (const f of Object.keys(this.wanted)) await this.push(f)
    await this.request('configurationDone')
    await launched
  }

  private async push(file: string) {
    const list = [...(this.wanted[file] ?? [])]
    if (this.temporary?.file === file && !list.some((b) => b.line === this.temporary!.line)) list.push({ line: this.temporary.line })
    await this.request('setBreakpoints', {
      source: { path: file, name: path.basename(file) },
      breakpoints: list.map((b) => ({ line: b.line, ...(b.condition ? { condition: b.condition } : {}) }))
    })
  }

  private async message(m: any) {
    if (m.type === 'response') {
      const w = this.waiting.get(m.request_seq)
      this.waiting.delete(m.request_seq)
      if (m.success) w?.ok(m.body)
      else w?.fail(new Error(m.body?.error?.format || m.message || 'debugger error'))
      return
    }
    if (m.type !== 'event') return
    if (m.event === 'initialized') this.configured()
    else if (m.event === 'continued') this.host.emit({ type: 'running' })
    else if (m.event === 'exited') this.exitCode = m.body?.exitCode ?? null
    else if (m.event === 'terminated') setTimeout(() => this.finish(), 80)
    else if (m.event === 'stopped') {
      this.thread = m.body.threadId ?? this.thread
      if (this.entry) {
        this.entry = false
        await this.request('setFunctionBreakpoints', { breakpoints: [] }).catch(() => null)
      }
      if (this.temporary) {
        const f = this.temporary.file
        this.temporary = null
        await this.push(f).catch(() => null)
      }
      const frames = await this.frames().catch(() => [] as Frame[])
      const bad = m.body.reason === 'exception'
      if (!bad && !frames.some((f) => f.file)) return void this.action('continue')
      const sig = bad ? /EXC_\w+|SIG[A-Z]+/.exec(`${m.body.description ?? ''} ${m.body.text ?? ''}`)?.[0] ?? 'exception' : undefined
      this.host.emit({ type: 'stopped', reason: m.body.reason, signal: sig, frames })
    }
  }

  private async frames(): Promise<Frame[]> {
    const r = await this.request('stackTrace', { threadId: this.thread, startFrame: 0, levels: 60 })
    return r.stackFrames.map((f: any) => ({
      id: f.id, name: String(f.name).replace(/\(.*$/, ''),
      // Library frames have no readable source; the call stack still lists them.
      file: f.source?.path && !f.source.sourceReference ? f.source.path : null, line: f.line
    }))
  }

  async action(a: DebugAction) {
    const command = { continue: 'continue', next: 'next', stepIn: 'stepIn', stepOut: 'stepOut', pause: 'pause' }[a]
    await this.request(command, { threadId: this.thread })
    if (a !== 'pause') this.host.emit({ type: 'running' })
  }

  async runTo(file: string, line: number) {
    this.temporary = { file, line }
    await this.push(file)
    await this.action('continue')
  }

  async setBreakpoints(file: string, list: Breakpoint[]) {
    this.wanted[file] = list
    await this.push(file)
  }

  private map = (v: any): Variable => ({
    name: v.name,
    value: String(v.value ?? v.result ?? '').replace(/^std::\S.* size=(\d+)$/, 'size=$1').replace(/^(\S.*) @ 0x[0-9a-f]+$/, '{…}')
      // LLDB puts an address before a reference, or shows nothing else. A beginner wants the value.
      .replace(/^0x[0-9a-f]+(?: (.+))?$/s, (a, rest) => (/&$/.test(String(v.type)) ? rest ?? '{…}' : a)),
    type: String(v.type ?? '').replace(/std::(__1::)?/g, ''),
    ref: /(^|\s|::)string( &)?$/.test(String(v.type ?? '')) ? 0 : v.variablesReference || 0
  })

  async variables(frame: number): Promise<Variable[]> {
    const s = await this.request('scopes', { frameId: frame })
    const locals = s.scopes.find((x: any) => /local/i.test(x.name)) ?? s.scopes[0]
    return locals ? this.children(locals.variablesReference) : []
  }

  async children(ref: number): Promise<Variable[]> {
    const r = await this.request('variables', { variablesReference: ref, start: 0, count: 200 })
    return r.variables.filter((v: any) => v.name !== '[raw]').map(this.map)
  }

  async evaluate(expr: string, frame: number): Promise<Variable> {
    const r = await this.request('evaluate', { expression: expr, frameId: frame, context: 'watch' })
    return this.map({ ...r, name: expr })
  }

  private finish() {
    if (this.ended) return
    this.ended = true
    for (const w of this.waiting.values()) w.fail(new Error('ended'))
    this.waiting.clear()
    this.proc.kill()
    this.terminal?.close()
    this.host.emit({ type: 'ended', code: this.exitCode })
  }

  stop() {
    if (this.ended) return
    this.request('disconnect', { terminateDebuggee: true }).catch(() => null)
    setTimeout(() => this.finish(), 300)
  }
}
