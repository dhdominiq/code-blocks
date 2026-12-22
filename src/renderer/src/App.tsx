import { useEffect, useRef, useState } from 'react'
import * as a from './actions'
import { createEditor } from './editor'
import { set, useApp } from './store'
import { Bottom } from './ui/Bottom'
import { Debug } from './ui/Debug'
import { Dialogs } from './ui/Dialogs'
import { Context, editorMenu, StatusBar, Tabs, TitleBar, Toast, Toolbar } from './ui/Shell'
import { Side } from './ui/Side'
import { Start } from './ui/Start'
import { Tour } from './ui/Tour'

const stored = (k: string, d: number) => Number(localStorage.getItem(k)) || d
function useSize(key: string, start: number, min: number, max: () => number) {
  const [v, setV] = useState(() => stored(key, start))
  const grab = (axis: 'x' | 'y', sign: 1 | -1) => ({
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      const el = e.currentTarget
      const from = axis === 'x' ? e.clientX : e.clientY
      let now = v
      el.setPointerCapture(e.pointerId)
      const move = (m: PointerEvent) => {
        now = Math.round(Math.max(min, Math.min(max(), v + sign * ((axis === 'x' ? m.clientX : m.clientY) - from))))
        setV(now)
      }
      const up = () => {
        el.removeEventListener('pointermove', move)
        localStorage.setItem(key, String(now))
      }
      el.addEventListener('pointermove', move)
      el.addEventListener('lostpointercapture', up, { once: true })
    },
    onDoubleClick: () => { setV(start); localStorage.setItem(key, String(start)) }
  })
  return [Math.min(v, Math.max(min, max())), grab] as const
}

function EditorPane() {
  const ref = useRef<HTMLDivElement>(null)
  const empty = useApp((s) => !s.active)
  useEffect(() => createEditor(ref.current!), [])
  return <div className="editor" ref={ref} onContextMenu={editorMenu} style={{ visibility: empty ? 'hidden' : undefined }} />
}

export function App() {
  const ready = useApp((s) => s.ready)
  const any = useApp((s) => s.docs.length > 0)
  const sideOpen = useApp((s) => s.sideOpen)
  const bottomOpen = useApp((s) => s.bottomOpen)
  const debug = useApp((s) => s.debug !== 'off')
  const launcher = useApp((s) => s.dialog?.kind === 'start')
  const [side, grabSide] = useSize('side', 280, 220, () => innerWidth * 0.4)
  const [bottom, grabBottom] = useSize('bottom', 240, 110, () => innerHeight * 0.65)
  const [right, grabRight] = useSize('right', 320, 220, () => innerWidth * 0.45)
  useEffect(() => { void a.start() }, [])
  return (
    <div className="app" onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
      onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); void (async (l) => { for (const f of l) await a.openPath(window.ceplus.pathOf(f)) })([...e.dataTransfer.files]) }}
      onContextMenu={(e) => { if (!(e.target as HTMLElement).closest('.monaco-editor')) set({ context: null }) }}>
      <TitleBar />
      <Toolbar />
      <div className="work">
        {sideOpen && <><div style={{ width: side }} className="pane"><Side /></div><div className="grip x" {...grabSide('x', 1)} /></>}
        <div className="middle">
          <div className="stage">
            <Tabs />
            <div className="editor-wrap"><EditorPane />{ready && !any && !launcher && <Start />}</div>
          </div>
          {bottomOpen && any && <><div className="grip y" {...grabBottom('y', -1)} /><div style={{ height: bottom }} className="pane"><Bottom /></div></>}
        </div>
        {debug && <><div className="grip x" {...grabRight('x', -1)} /><div style={{ width: right }} className="pane"><Debug /></div></>}
      </div>
      <StatusBar />
      <Dialogs />
      <Context />
      <Toast />
      <Tour />
    </div>
  )
}
