import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as a from '../actions'
import { keyLabel } from '../commands'
import { useT, type Key } from '../i18n'
import { set, useApp } from '../store'

/** Each step points at a real part of the window. `before` makes sure that part is visible. */
const STEPS: { at: string; title: Key; text: Key; before?: () => void }[] = [
  { at: '.stage', title: 'tourEditor', text: 'tourEditorText' },
  { at: '[data-cmd="run.buildRun"], [data-cmd="run.stop"]', title: 'tourRun', text: 'tourRunText' },
  { at: '[data-cmd="file.save"]', title: 'tourSave', text: 'tourSaveText' },
  { at: '.bottom', title: 'tourConsole', text: 'tourConsoleText', before: () => a.show('console') },
  { at: '[data-tab=problems]', title: 'tourProblems', text: 'tourProblemsText', before: () => set({ bottomOpen: true }) },
  { at: '[data-cmd="debug.start"]', title: 'tourDebug', text: 'tourDebugText' },
  { at: '.side', title: 'tourFiles', text: 'tourFilesText', before: () => set({ side: 'files', sideOpen: true }) },
  { at: '[data-side=learn]', title: 'tourLearn', text: 'tourLearnText', before: () => set({ sideOpen: true }) },
  { at: '[data-cmd="file.settings"]', title: 'tourSettings', text: 'tourSettingsText' }
]
const GAP = 12

export function Tour() {
  const step = useApp((s) => s.tour)
  return step === null || !STEPS[step] ? null : <Step n={step} />
}

function Step({ n }: { n: number }) {
  const t = useT()
  const s = STEPS[n]
  const box = useRef<HTMLDivElement>(null)
  const [hole, setHole] = useState<DOMRect | null>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    s.before?.()
    const place = () => {
      const r = document.querySelector(s.at)?.getBoundingClientRect() ?? null
      // The frame stays inside the window, also around a part at its edge.
      const [l, u] = r ? [Math.max(0, r.left - 3), Math.max(0, r.top - 3)] : [0, 0]
      setHole(r && new DOMRect(l, u, Math.min(innerWidth, r.right + 3) - l, Math.min(innerHeight, r.bottom + 3) - u))
      const b = box.current!.getBoundingClientRect()
      const clamp = (v: number, size: number, max: number) => Math.max(GAP, Math.min(v, max - size - GAP))
      if (!r) return setPos({ left: (innerWidth - b.width) / 2, top: (innerHeight - b.height) / 2 })
      // Below, above, right, left; a part that fills the window gets the box inside it.
      const mid = { left: clamp(r.left + r.width / 2 - b.width / 2, b.width, innerWidth), top: clamp(r.top + r.height / 2 - b.height / 2, b.height, innerHeight) }
      if (r.bottom + b.height + 2 * GAP < innerHeight) setPos({ left: mid.left, top: r.bottom + GAP })
      else if (r.top - b.height - 2 * GAP > 0) setPos({ left: mid.left, top: r.top - b.height - GAP })
      else if (r.right + b.width + 2 * GAP < innerWidth) setPos({ left: r.right + GAP, top: mid.top })
      else if (r.left - b.width - 2 * GAP > 0) setPos({ left: r.left - b.width - GAP, top: mid.top })
      else setPos(mid)
    }
    place()
    const again = requestAnimationFrame(place)
    window.addEventListener('resize', place)
    return () => {
      cancelAnimationFrame(again)
      window.removeEventListener('resize', place)
    }
  }, [n])
  const end = () => {
    set({ tour: null })
    void a.changeSettings({ tourDone: true })
    a.focusEditor()
  }
  const last = n === STEPS.length - 1
  const go = (to: number) => (to >= STEPS.length ? end() : set({ tour: Math.max(0, to) }))
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('.primary')?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end()
      else if (e.key === 'ArrowRight') go(n + 1)
      else if (e.key === 'ArrowLeft') go(n - 1)
      else if (e.key === 'Tab') {
        const all = [...box.current!.querySelectorAll<HTMLElement>('button')]
        const i = all.indexOf(document.activeElement as HTMLElement)
        all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length]?.focus()
      } else {
        // Nothing behind the box should react while it is open; Enter and space press its button.
        if (e.key !== 'Enter' && e.key !== ' ') e.preventDefault()
        e.stopPropagation()
        return
      }
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [n])
  return (
    <div className="tour">
      {hole && <div className="tour-hole" style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height }} />}
      <div className="tour-box" role="dialog" aria-modal="true" aria-label={t(s.title)} ref={box} style={pos ?? { visibility: 'hidden' }}>
        <h2>{t(s.title)}</h2>
        <p>{t(s.text, keyLabel('file.save'), keyLabel('run.buildRun'))}</p>
        <div className="tour-end">
          <small>{n + 1} / {STEPS.length}</small>
          {!last && <button className="btn small" onClick={end} data-tour="skip">{t('tourSkip')}</button>}
          {n > 0 && <button className="btn small" onClick={() => go(n - 1)} data-tour="back">{t('tourBack')}</button>}
          <button className="btn small primary" onClick={() => go(n + 1)} data-tour="next">{t(last ? 'tourEnd' : 'tourNext')}</button>
        </div>
      </div>
    </div>
  )
}
