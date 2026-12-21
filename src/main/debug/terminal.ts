import * as pty from 'node-pty'
import { Feed } from '../run'
import type { DebugHost } from './types'

interface RawTerminal {
  _master: NodeJS.ReadWriteStream & { destroy(): void }
  _slave: { pause(): void; destroy(): void }
  _pty: string
  resize(c: number, r: number): void
}

/**
 * Opens a terminal device for the debugged program (Linux and macOS), so its input and output
 * never mix with the debugger's own.
 */
export function openTerminal(host: DebugHost, cols: number, rows: number): { path: string; close(): void } {
  const term = (pty as unknown as { open(o: object): RawTerminal }).open({ cols, rows })
  // node-pty would read from the program's side too and steal the user's input.
  term._slave.pause()
  const feed = new Feed((s) => host.output(s))
  let open = true
  term._master.on('data', (s: string) => feed.push(s))
  term._master.on('error', () => { /* closed together with the session */ })
  host.onInput((s) => open && term._master.write(s))
  host.onResize((c, r) => open && term.resize(c, r))
  return {
    path: term._pty,
    close() {
      if (!open) return
      open = false
      feed.flush()
      // Never call term.destroy(): a terminal without a child has pid -1, and node-pty would
      // then send SIGHUP to every process of the user.
      term._slave.destroy()
      term._master.destroy()
    }
  }
}
