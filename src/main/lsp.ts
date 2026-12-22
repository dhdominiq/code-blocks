import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import type { Settings, Toolchain } from '../shared/types'
import { findClangd, toolEnv } from './toolchain'

let proc: ChildProcessWithoutNullStreams | null = null

export function startServer(root: string, s: Settings, tools: Toolchain, onMessage: (m: unknown) => void, onExit: () => void): boolean {
  stopServer()
  const clangd = findClangd()
  if (!clangd) return false
  const args = [
    '--background-index', '--header-insertion=never', '--completion-style=detailed', '--function-arg-placeholders=0',
    '--limit-results=60', '--pch-storage=memory', '-j=3', '--log=error',
    `--fallback-style=${s.braceStyle === 'newline' ? 'Microsoft' : 'WebKit'}`
  ]
  // Both slash styles: on Windows it is not documented which one clangd compares against.
  if (tools.ok) args.push(`--query-driver=${[...new Set([tools.cxx, tools.cc].flatMap((p) => [p, p.replace(/\\/g, '/')]))].join(',')}`)
  const p = spawn(clangd, args, { cwd: root, env: toolEnv(tools), windowsHide: true })
  proc = p
  let buf = Buffer.alloc(0)
  p.stdout.on('data', (chunk: Buffer) => {
    buf = Buffer.concat([buf, chunk])
    for (;;) {
      const head = buf.indexOf('\r\n\r\n')
      if (head < 0) return
      const len = Number(/Content-Length: (\d+)/i.exec(buf.toString('latin1', 0, head))?.[1])
      if (buf.length < head + 4 + len) return
      const body = buf.toString('utf8', head + 4, head + 4 + len)
      buf = buf.subarray(head + 4 + len)
      if (proc === p) onMessage(JSON.parse(body))
    }
  })
  p.stderr.resume()
  p.stdin.on('error', () => { /* reported through exit */ })
  p.on('error', () => { /* reported through exit */ })
  p.on('close', () => {
    if (proc !== p) return
    proc = null
    onExit()
  })
  return true
}

export function sendServer(message: unknown) {
  if (!proc?.stdin.writable) return
  const body = Buffer.from(JSON.stringify(message))
  proc.stdin.write(`Content-Length: ${body.length}\r\n\r\n`)
  proc.stdin.write(body)
}

export function stopServer() {
  const p = proc
  proc = null
  // Asked politely, clangd first finishes its background work, and with its folder gone it never does.
  p?.kill('SIGKILL')
}
process.on('exit', stopServer)
