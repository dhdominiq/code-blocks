import { useEffect, useRef, useState } from 'react'
import type { Variable } from '../../../shared/types'
import * as a from '../actions'
import { api, basename } from '../api'
import * as ed from '../editor'
import { useT } from '../i18n'
import { set, useApp } from '../store'
import { Icon } from './Icon'

/** Expanded items and previous values are remembered by path, because the debugger's own handles change at every stop. */
const expanded = new Set<string>()
const before = new Map<string, string>()

function Row({ v, path, depth, onRemove }: { v: Variable; path: string; depth: number; onRemove?: () => void }) {
  const [open, setOpen] = useState(expanded.has(path))
  const [kids, setKids] = useState<Variable[] | null>(null)
  const old = useRef(before.get(path))
  const changed = old.current !== undefined && old.current !== v.value
  useEffect(() => { before.set(path, v.value) }, [path, v.value])
  useEffect(() => {
    if (!open || !v.ref) return
    let on = true
    api.debugChildren(v.ref).then((k) => on && setKids(k), () => on && setKids([]))
    return () => { on = false }
  }, [open, v.ref])
  const toggle = () => {
    if (open) expanded.delete(path)
    else expanded.add(path)
    setOpen(!open)
  }
  return (
    <>
      <div className={`var${changed ? ' changed' : ''}`} style={{ paddingLeft: 8 + depth * 14 }} title={v.type ? `${v.type} ${v.name} = ${v.value}` : v.value}>
        {v.ref ? <button className={`twist${open ? ' open' : ''}`} aria-expanded={open} aria-label={v.name} onClick={toggle}><Icon name="chevron" size={13} /></button> : <span className="twist" />}
        <span className="var-name">{v.name}</span><span className="var-value">{v.value}</span><span className="var-type">{v.type}</span>
        {onRemove && <button className="mini" aria-label="×" onClick={onRemove}><Icon name="close" size={13} /></button>}
      </div>
      {open && kids?.map((k, i) => <Row key={`${k.name}${i}`} v={k} path={`${path}/${k.name}`} depth={depth + 1} />)}
    </>
  )
}

export function Debug() {
  const t = useT()
  const { debug, frames, frame, stops, watches, breakpoints, crash } = useApp()
  const paused = debug === 'paused'
  const [vars, setVars] = useState<Variable[]>([])
  const [seen, setSeen] = useState<(Variable | null)[]>([])
  const [expr, setExpr] = useState('')
  const id = frames[frame]?.id ?? 0
  const scope = frames[frame]?.name ?? ''
  useEffect(() => {
    if (!paused) return
    let on = true
    void (async () => {
      const v = await api.debugVariables(id).catch(() => [])
      const w: (Variable | null)[] = []
      for (const x of watches) w.push(await api.debugEvaluate(x, id).catch(() => null))
      if (on) { setVars(v); setSeen(w) }
    })()
    return () => { on = false }
  }, [paused, stops, id, watches])
  const marks = Object.entries(breakpoints).flatMap(([f, l]) => l.map((b) => ({ f, ...b })))
  return (
    <aside className="debug">
      {crash && <p className="crash" role="alert">{t('crashed', crash)}</p>}
      <h3>{t('variables')}</h3>
      <div className={paused ? '' : 'stale'}>
        {!paused && !vars.length ? <p className="empty">{t('varsRunning')}</p> : !vars.length ? <p className="empty">{t('noVars')}</p>
          : vars.map((v, i) => <Row key={`${scope}${stops}${v.name}${i}`} v={v} path={`${scope}:${v.name}`} depth={0} />)}
      </div>
      <h3>{t('watches')}</h3>
      {watches.map((w, i) => <Row key={`${stops}${w}`} v={seen[i] ?? { name: w, value: paused ? '?' : '', type: '', ref: 0 }} path={`watch:${w}`} depth={0} onRemove={() => set({ watches: watches.filter((x) => x !== w) })} />)}
      <form onSubmit={(e) => { e.preventDefault(); const x = expr.trim(); if (x && !watches.includes(x)) set({ watches: [...watches, x] }); setExpr('') }}>
        <input value={expr} onChange={(e) => setExpr(e.target.value)} placeholder={t('addWatch')} aria-label={t('addWatch')} />
      </form>
      <h3>{t('callStack')}</h3>
      {paused && frames.filter((f) => f.file || f === frames[0]).map((f) => { const i = frames.indexOf(f); return <button key={i} className={`row frame${i === frame ? ' active' : ''}`} onClick={() => void a.showFrame(i)}><span>{f.name}</span><small>{f.file ? `${basename(f.file)}:${f.line}` : ''}</small></button> })}
      <h3>{t('breakpoints')}</h3>
      {!marks.length && <p className="empty">{t('noBreakpoints')}</p>}
      {marks.map((b) => (
        <div key={`${b.f}${b.line}`} className="row bp">
          <i className={b.condition ? 'dot cond' : 'dot'} /><button className="grow" onClick={() => void a.goToFile(b.f, b.line)}>{basename(b.f)}:{b.line}{b.condition && <small> {b.condition}</small>}</button>
          <button className="link" onClick={() => void ed.editCondition(b.f, b.line)}>{t('editCondition')}</button>
          <button className="mini" aria-label={t('remove')} onClick={() => ed.toggleBreakpoint(b.f, b.line)}><Icon name="close" size={13} /></button>
        </div>
      ))}
    </aside>
  )
}
