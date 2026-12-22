import { spawn } from 'node:child_process'
import path from 'node:path'
import * as pty from 'node-pty'
import { sameOutput } from '../shared/diagnostics'
import type { ProgramExit, TestResult, Toolchain } from '../shared/types'
import { toolEnv } from './toolchain'

const win = process.platform === 'win32'
const HIGH_WATER = 400_000

/** Collects terminal output and slows the program down when the window cannot keep up. */
export class Feed {
  private buf = ''
  private timer: NodeJS.Timeout | null = null
  private unacked = 0
  private paused = false
  constructor(private send: (s: string) => void, private flow?: { pause(): void; resume(): void }) {}
  push(s: string) {
    this.buf += s
    this.timer ??= setTimeout(() => this.flush(), 12)
    if (!this.paused && this.flow && this.unacked + this.buf.length > HIGH_WATER) {
      this.paused = true
      this.flow.pause()
    }
  }
  flush() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    if (!this.buf) return
    this.unacked += this.buf.length
    this.send(this.buf)
    this.buf = ''
  }
  ack(n: number) {
    this.unacked = Math.max(0, this.unacked - n)
    if (this.paused && this.unacked < HIGH_WATER / 4) {
      this.paused = false
      this.flow?.resume()
    }
  }
}

let current: { term: pty.IPty; feed: Feed; id: number; stopped?: boolean } | null = null
let counter = 0

function cleanEnv(tools: Toolchain): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(toolEnv(tools))) if (v !== undefined) out[k] = v
  return out
}

export function startProgram(
  o: { exe: string; args: string[]; cwd: string; cols: number; rows: number; tools: Toolchain },
  onData: (s: string) => void,
  onExit: (e: ProgramExit) => void
): number {
  stopProgram()
  const id = ++counter
  const opts = { name: 'xterm-256color', cols: o.cols, rows: o.rows, cwd: o.cwd, env: cleanEnv(o.tools) }
  const started = performance.now()
  let term: pty.IPty
  if (win) {
    // UTF-8 code page, so Polish letters from UTF-8 sources are printed correctly.
    const line = [o.exe, ...o.args].map((a) => `"${a.replace(/"/g, '\\"')}"`).join(' ')
    term = pty.spawn(process.env.ComSpec || 'cmd.exe', `/d /s /c "chcp 65001>nul & ${line}"`, opts)
  } else {
    term = pty.spawn(o.exe, o.args, opts)
  }
  const feed = new Feed(onData, { pause: () => term.pause(), resume: () => term.resume() })
  current = { term, feed, id }
  term.onData((s) => feed.push(s))
  term.onExit(({ exitCode, signal }) => {
    const ms = performance.now() - started
    feed.flush()
    if (current?.id === id) current = null
    onExit({ id, code: exitCode, signal: signal ?? 0, ms })
  })
  return id
}

export const runInput = (s: string) => current?.term.write(s)
export const runAck = (n: number) => current?.feed.ack(n)
export function runResize(cols: number, rows: number) {
  if (current?.stopped) return
  try {
    current?.term.resize(cols, rows)
  } catch { /* the program has just ended */ }
}
export function stopProgram() {
  if (!current) return
  try {
    if (win) {
      // On Windows a second kill(), or a resize after it, uses freed memory in node-pty and ends the
      // whole app (microsoft/node-pty#983), so an impatient second "Stop" must not get there.
      if (current.stopped) return
      current.stopped = true
      current.term.kill()
    } else {
      current.term.resume()
      process.kill(current.term.pid, 'SIGKILL')
    }
  } catch { /* already gone */ }
}
export const isRunning = () => !!current

export function runTest(exe: string, args: string[], cwd: string, tools: Toolchain, input: string, expected: string, limit = 5000): Promise<TestResult> {
  return new Promise((done) => {
    const started = performance.now()
    const child = spawn(exe, args, { cwd, env: toolEnv(tools), windowsHide: true })
    const parts: Buffer[] = []
    let size = 0
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, limit)
    const take = (b: Buffer) => {
      size += b.length
      parts.push(b)
      if (size > 2_000_000) {
        timedOut = true
        child.kill('SIGKILL')
      }
    }
    child.stdout.on('data', take)
    child.stdin.on('error', () => { /* the program may end without reading everything */ })
    child.stderr.resume()
    child.on('error', () => {
      clearTimeout(timer)
      done({ status: 'crash', output: '', ms: 0, code: null })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      const output = Buffer.concat(parts).toString('utf8').slice(0, 100_000)
      const ms = performance.now() - started
      const status = timedOut ? 'timeout' : code !== 0 ? 'crash' : sameOutput(output, expected) ? 'pass' : 'fail'
      done({ status, output, ms, code })
    })
    child.stdin.end(input.endsWith('\n') || !input ? input : input + '\n')
  })
}

export const testsFile = (owner: string) =>
  path.join(path.dirname(owner), path.basename(owner, path.extname(owner)) + '.tests.json')
