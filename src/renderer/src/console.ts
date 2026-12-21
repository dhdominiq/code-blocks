import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { api, isMac, on } from './api'
import { get } from './store'

const term = new Terminal({
  fontFamily: "'JetBrains Mono', monospace", fontSize: 14, lineHeight: 1.25, cursorBlink: true, scrollback: 10000, convertEol: false, allowProposedApi: false
})
const fit = new FitAddon()
term.loadAddon(fit)
const host = document.createElement('div')
host.className = 'term'
let opened = false

const live = () => get().running || get().debug !== 'off'
term.onData((d) => live() && void api.runInput(d))
term.onResize(({ cols, rows }) => live() && void api.runResize(cols, rows))
term.attachCustomKeyEventHandler((e) => {
  if (e.type !== 'keydown') return true
  const mod = isMac ? e.metaKey : e.ctrlKey
  if (mod && e.code === 'KeyC' && term.hasSelection()) {
    void navigator.clipboard.writeText(term.getSelection())
    term.clearSelection()
    e.preventDefault()
    return false
  }
  // Let the browser deliver a normal paste event, which the terminal understands.
  if (mod && e.code === 'KeyV') return false
  return true
})
on('runData', (s) => term.write(s, () => void api.runAck(s.length)))

export function attach(el: HTMLElement): () => void {
  el.appendChild(host)
  if (!opened) {
    term.open(host)
    opened = true
  }
  const ro = new ResizeObserver(() => el.clientHeight > 20 && fit.fit())
  ro.observe(el)
  return () => {
    ro.disconnect()
    host.remove()
  }
}
export const size = (): [number, number] => {
  if (host.isConnected && host.clientHeight > 20) fit.fit()
  return [Math.max(20, term.cols), Math.max(5, term.rows)]
}
export const focus = () => term.focus()
export const reset = () => term.reset()
const COLORS = { good: '32', bad: '31', hint: '33', plain: '90' }
export function note(text: string, kind: keyof typeof COLORS = 'plain') {
  // Written after pending output; starts on a new line only when the cursor is not on one already.
  term.write('', () => {
    const nl = term.buffer.active.cursorX > 0 ? '\r\n' : ''
    term.write(`${nl}\x1b[0m\x1b[${COLORS[kind]}m${text}\x1b[0m\r\n`)
  })
}
/** Whole text of the console, for tests and for "copy all". */
export function text(): string {
  const b = term.buffer.active
  const out: string[] = []
  for (let i = 0; i < b.length; i++) {
    const l = b.getLine(i)!
    const s = l.translateToString(true)
    if (l.isWrapped && out.length) out[out.length - 1] += s
    else out.push(s)
  }
  return out.join('\n').trimEnd()
}
export function theme(dark: boolean) {
  term.options.theme = dark
    ? { background: '#1e1e1f', foreground: '#e9e9eb', cursor: '#e9e9eb', selectionBackground: '#3b6390', black: '#3b3b3e', red: '#ff7b76', green: '#5fd39a', yellow: '#f5c869', blue: '#7fb0ff', magenta: '#d5a9f2', cyan: '#72d5d9', white: '#dfe4f0', brightBlack: '#8a93ab' }
    : { background: '#ffffff', foreground: '#1d1d1f', cursor: '#1d1d1f', selectionBackground: '#b9d7f8', black: '#1d1d1f', red: '#c42e28', green: '#17703d', yellow: '#855700', blue: '#1f5fd0', magenta: '#7a3fb0', cyan: '#0c6f78', white: '#586178', brightBlack: '#6b7387' }
}
