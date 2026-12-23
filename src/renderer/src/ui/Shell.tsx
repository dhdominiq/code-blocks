import { useEffect, useRef, useState } from 'react'
import * as a from '../actions'
import { api, basename, dirname, isMac } from '../api'
import { buildMenus, command, keyLabel, pretty, run } from '../commands'
import * as ed from '../editor'
import { t, useT, type Key } from '../i18n'
import { projectOf, set, targetOf, useApp, type App, type ContextItem } from '../store'
import type { MenuItem } from '../../../shared/types'
import { useClock } from './Exam'
import { FileIcon, Icon, Logo, type IconName } from './Icon'

/* ---- title bar with the menu (Windows and Linux); macOS uses the system menu ---- */

function MenuBar() {
  useT()
  const s = useApp()
  const [open, setOpen] = useState<number | null>(null)
  const [sub, setSub] = useState<number | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const last = useRef<HTMLElement | null>(null)
  useEffect(() => {
    setSub(null)
    if (open === null) return
    const off = (e: MouseEvent) => !bar.current?.contains(e.target as Node) && setOpen(null)
    window.addEventListener('mousedown', off)
    return () => window.removeEventListener('mousedown', off)
  }, [open])
  const menus = buildMenus(s)
  const close = () => {
    setOpen(null)
    last.current?.focus()
  }
  const key = (e: React.KeyboardEvent) => {
    if (open === null) return
    const items = [...(bar.current?.querySelectorAll<HTMLElement>('.menu-item:not([aria-disabled=true])') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const here = items[i]
    const inside = !!here?.closest('.submenu')
    if (e.key === 'Escape') close()
    else if (e.key === 'ArrowRight' && here?.getAttribute('aria-haspopup')) {
      here.click()
      requestAnimationFrame(() => here.parentElement?.querySelector<HTMLElement>('.submenu .menu-item')?.focus())
    } else if (e.key === 'ArrowLeft' && inside) {
      here.closest('.menu-line')?.querySelector<HTMLElement>('.menu-item')?.focus()
      setSub(null)
    } else if (e.key === 'ArrowRight') setOpen((open + 1) % menus.length)
    else if (e.key === 'ArrowLeft') setOpen((open - 1 + menus.length) % menus.length)
    else if (e.key === 'ArrowDown') items[(i + 1) % items.length]?.focus()
    else if (e.key === 'ArrowUp') items[(i - 1 + items.length) % items.length]?.focus()
    else return
    e.preventDefault()
  }
  const item = (x: MenuItem, n: number): React.ReactNode => {
    if (x.separator) return <hr key={n} />
    const off = x.enabled === false || x.items?.length === 0
    const shown = x.items && sub === n
    return (
      <div key={n} className="menu-line" onMouseEnter={() => setSub(x.items ? n : null)}>
        <button className="menu-item" role="menuitem" aria-disabled={off} aria-haspopup={x.items ? 'true' : undefined} aria-expanded={x.items ? !!shown : undefined} tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (off) return
            if (x.items) return setSub(n)
            close()
            if (x.id) run(x.id)
            else editRole(x.role!)
          }}>
          <span className="menu-check">{x.checked && <Icon name="checked" />}</span>
          <span>{x.label}</span>{x.items ? <span className="menu-more"><Icon name="chevron" /></span> : <kbd>{pretty(x.key)}</kbd>}
        </button>
        {shown && !off && <div className="popup menu submenu" role="menu">{x.items!.map((y, i) => y.separator ? <hr key={i} /> : (
          <button key={i} className="menu-item" role="menuitem" aria-disabled={y.enabled === false} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => { if (y.enabled === false) return; close(); run(y.id!) }}>
            <span className="menu-check">{y.checked && <Icon name="checked" />}</span><span>{y.label}</span>
          </button>
        ))}</div>}
      </div>
    )
  }
  return (
    <div className="menubar" ref={bar} role="menubar" onKeyDown={key}>
      {menus.map((m, i) => (
        <div key={i} className="menu-root">
          <button className="menu-top" role="menuitem" aria-haspopup="true" aria-expanded={open === i}
            onMouseDown={(e) => { e.preventDefault(); if (open === null) last.current = document.activeElement as HTMLElement; setOpen(open === i ? null : i) }}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && open === null && (last.current = null, setOpen(i))}
            onMouseEnter={() => open !== null && setOpen(i)}>{m.label}</button>
          {open === i && (
            <div className="popup menu" role="menu">
              {m.items.map((x, n) => item(x, n))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
function editRole(role: string) {
  if (role === 'paste') {
    void api.clipboardText().then((text) => {
      if (ed.editor?.hasTextFocus()) ed.editor.trigger('menu', 'paste', { text })
      else document.execCommand('insertText', false, text)
    })
  } else if (role === 'selectAll' && ed.editor?.hasTextFocus()) ed.act('editor.action.selectAll')
  else document.execCommand(role)
}

/** Right-click in the editor: the app's own menu, in its language and with its shortcuts. */
export function editorMenu(e: React.MouseEvent) {
  const editor = ed.editor
  if (!editor?.getModel() || !(e.target as HTMLElement).closest('.monaco-editor')) return
  e.preventDefault()
  // In the margin the right button sets a breakpoint condition.
  if ((e.target as HTMLElement).closest('.margin, .find-widget, .rename-box')) return
  let { clientX: x, clientY: y } = e
  const at = e.button === 2 ? editor.getTargetAtClientPoint(x, y)?.position : null
  if (at) {
    if (!editor.getSelections()?.some((r) => !r.isEmpty() && r.containsPosition(at))) editor.setPosition(at)
  } else if (e.button !== 2) {
    // Opened from the keyboard: show it at the text cursor.
    const c = editor.getScrolledVisiblePosition(editor.getPosition()!)
    const box = editor.getDomNode()!.getBoundingClientRect()
    if (c) [x, y] = [box.left + c.left, box.top + c.top + c.height]
  }
  editor.focus()
  const s = useApp.getState()
  const empty = !!editor.getSelection()?.isEmpty()
  const cmd = (id: Key): ContextItem => ({ label: t(id), key: keyLabel(id), run: () => run(id), disabled: !!command(id).on && !command(id).on!(s) })
  const role = (id: 'cut' | 'copy' | 'paste', key: string, disabled = false): ContextItem => ({ label: t(id), key: pretty(key), run: () => { editor.focus(); editRole(id) }, disabled })
  const line: ContextItem = { separator: true }
  set({ context: { x, y, items: [
    role('cut', 'Mod+X', empty), role('copy', 'Mod+C', empty), role('paste', 'Mod+V'), line,
    cmd('search.definition'), cmd('search.references'), cmd('edit.rename'), line,
    cmd('edit.comment'), cmd('edit.format'), line,
    cmd('debug.breakpoint'), cmd('debug.runTo')
  ] } })
}

export function TitleBar() {
  const active = useApp((s) => s.active)
  const project = useApp((s) => projectOf(s.active, s.projects)?.title)
  const title = active ? `${basename(active)}${project ? ` · ${project}` : ''}` : 'CePlus'
  useEffect(() => { document.title = active ? `${basename(active)} · CePlus` : 'CePlus' }, [active])
  return (
    <header className={isMac ? 'titlebar mac' : 'titlebar'}>
      {!isMac && <><span className="logo"><Logo size={20} /></span><MenuBar /></>}
      <span className="title">{title}</span>
    </header>
  )
}

/* ---- toolbar ---- */

function Tool({ id, icon, label, kind, tip }: { id: Key; icon: IconName; label?: boolean | Key; kind?: string; tip?: Key }) {
  const t = useT()
  const enabled = useApp((s) => { const c = command(id); return !c.on || c.on(s) })
  const k = keyLabel(id)
  return (
    <button className={`tool ${kind ?? ''}`} disabled={!enabled} onClick={() => run(id)} title={`${t(id)}${k ? `  (${k})` : ''}${tip ? `\n${t(tip)}` : ''}`} aria-label={t(id)} data-cmd={id}>
      <Icon name={icon} />{label && <span>{t(label === true ? id : label).replace('…', '')}</span>}
    </button>
  )
}

function SubjectChip() {
  const t = useT()
  const s = useApp()
  const sub = a.subjectOf(s)
  if (!sub) return null
  const p = s.projects.find((x) => x.file === sub.path)
  return (
    <div className="subject">
      {p ? <Icon name="project" /> : <FileIcon path={sub.path} />}
      <span className="subject-name" title={sub.path}>{sub.label}</span>
      {p && p.targets.length > 1 && (
        <select value={targetOf(p, s.target)} onChange={(e) => a.setTarget(p.file, e.target.value)} aria-label={t('target')} title={t('target')} disabled={s.building || s.debug !== 'off'}>
          {p.targets.map((x) => <option key={x.name}>{x.name}</option>)}
        </select>
      )}
    </div>
  )
}

export function Toolbar() {
  const t = useT()
  const debug = useApp((s) => s.debug)
  const busy = useApp((s) => s.running || s.building)
  const theme = useApp((s) => s.settings.theme)
  const clock = useClock()
  const examOpen = useApp((s) => s.sideOpen && s.side === 'exam')
  const fresh = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const dialog = (tab: 'program' | 'project' | 'file' | 'class') => () => set({ dialog: { kind: 'new', tab } })
    set({ context: { x: r.left, y: r.bottom + 4, items: [
      { icon: 'newFile', label: t('file.quick'), key: keyLabel('file.quick'), run: () => run('file.quick') },
      { icon: 'project', label: `${t('newProject')}…`, run: dialog('project') },
      { separator: true },
      { icon: 'cpp', label: t('newFromTemplate'), run: dialog('program') },
      { icon: 'h', label: t('newNamed'), run: dialog('file') },
      { icon: 'class', label: t('newClass'), run: dialog('class') }
    ] } })
  }
  const dark = theme === 'system' ? ed.isDark() : theme === 'dark'
  return (
    <div className="toolbar" role="toolbar">
      <div className="group">
        <button className="tool" onMouseDown={(e) => e.stopPropagation()} onClick={fresh} title={t('tipNew')} aria-haspopup="menu" data-cmd="new"><Icon name="newFile" /><span>{t('newMenu')}</span><Icon name="down" /></button>
        <Tool id="file.open" icon="open" label tip="tipOpen" />
        <Tool id="file.save" icon="save" label />
        <i className="rule" />
        <Tool id="edit.undo" icon="undo" />
        <Tool id="edit.redo" icon="redo" />
      </div>
      <div className="group center">
        <SubjectChip />
        {debug === 'off' ? (
          <>
            <Tool id="run.build" icon="build" label tip="tipBuild" />
            {busy ? <Tool id="run.stop" icon="stop" label kind="wide stop" />
              : (
                <button className="tool run" disabled={!a.subjectOf()} onClick={() => run('run.buildRun')} title={`${t('run.buildRun')}  (${keyLabel('run.buildRun')})\n${t('tipRun')}`} data-cmd="run.buildRun">
                  <Icon name="play" /><span>{t('buildMenu')}</span><kbd>{keyLabel('run.buildRun')}</kbd>
                </button>
              )}
            <Tool id="debug.start" icon="bug" label="debugMenu" tip="tipDebug" />
          </>
        ) : (
          <div className="debugbar">
            {debug === 'running' ? <Tool id="debug.pause" icon="pause" label /> : <Tool id="debug.start" icon="resume" label="goOn" tip="tipGoOn" />}
            <Tool id="debug.next" icon="next" label tip="tipNext" />
            <Tool id="debug.stepIn" icon="stepIn" tip="tipStepIn" />
            <Tool id="debug.stepOut" icon="stepOut" tip="tipStepOut" />
            <Tool id="debug.runTo" icon="runTo" tip="tipRunTo" />
            <Tool id="debug.stop" icon="stop" />
          </div>
        )}
      </div>
      <div className="group end">
        <Tool id="edit.format" icon="tidy" label="tidy" tip="tipTidy" />
        <button className={`tool${clock ? ' clock' : examOpen ? ' on' : ''}`} onClick={() => run('exam.open')} title={`${t('exam.open')}\n${t('examMockNote')}`} aria-label={t('exam.open')} data-cmd="exam.open"><Icon name={clock ? 'timer' : 'exam'} />{clock ? <b>{clock}</b> : <span>{t('exam')}</span>}</button>
        <button className="tool" onClick={() => run('view.theme')} title={t('view.theme')} aria-label={t('view.theme')} data-cmd="view.theme"><Icon name={dark ? 'sun' : 'moon'} /></button>
        <Tool id="file.settings" icon="settings" />
      </div>
    </div>
  )
}

/* ---- editor tabs ---- */

export function Tabs() {
  const t = useT()
  const docs = useApp((s) => s.docs)
  const active = useApp((s) => s.active)
  const box = useRef<HTMLDivElement>(null)
  // The open file's tab stays in view, also when the window or a panel changes its width.
  useEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(() => box.current?.querySelector('.tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [active, docs.length])
  if (!docs.length) return null
  const names = docs.map((d) => basename(d.path))
  const move = (from: string, to: string) => set((s) => {
    const list = s.docs.filter((d) => d.path !== from)
    const moved = s.docs.find((d) => d.path === from)
    const i = s.docs.findIndex((d) => d.path === to)
    if (moved) list.splice(i, 0, moved)
    return { docs: list }
  })
  return (
    <div className="tabs" role="tablist" ref={box} onWheel={(e) => { if (box.current && !e.deltaX) box.current.scrollLeft += e.deltaY }}>
      {docs.map((d, i) => (
        <div key={d.path} className={`tab${d.path === active ? ' active' : ''}`} title={d.draft ? names[i] : d.path} draggable
          onDragStart={(e) => e.dataTransfer.setData('text/x-tab', d.path)} onDragOver={(e) => e.dataTransfer.types.includes('text/x-tab') && e.preventDefault()}
          onDrop={(e) => { const from = e.dataTransfer.getData('text/x-tab'); if (from) { e.preventDefault(); e.stopPropagation(); if (from !== d.path) move(from, d.path) } }}
          onAuxClick={(e) => e.button === 1 && void a.closeDocs([d.path])}
          onContextMenu={(e) => {
            e.preventDefault()
            set({ context: { x: e.clientX, y: e.clientY, items: [
              { label: t('close'), run: () => void a.closeDocs([d.path]) },
              { label: t('closeOthers'), run: () => void a.closeDocs(docs.filter((x) => x !== d).map((x) => x.path)) },
              { separator: true },
              ...(d.draft ? [{ label: t('file.saveAs'), run: () => void a.save(d.path) }] : [
                ...(d.readOnly ? [] : [{ label: t('rename'), run: () => void a.renamePath(d.path) }]),
                { label: t('copyPath'), run: () => void navigator.clipboard.writeText(d.path) },
                { label: t('reveal'), run: () => void api.reveal(d.path) }
              ])
            ] } })
          }}>
          <button role="tab" aria-selected={d.path === active} onClick={() => { a.activate(d.path); ed.editor?.focus() }}>
            <FileIcon path={d.path} /><span>{names[i]}</span>
            {names.filter((n) => n === names[i]).length > 1 && <small>{basename(dirname(d.path))}</small>}
          </button>
          <button className={`tab-close${d.dirty || d.draft ? ' dirty' : ''}`} aria-label={`${t('close')} ${names[i]}`} onClick={() => void a.closeDocs([d.path])}><i /><Icon name="close" /></button>
        </div>
      ))}
      <button className="tab-new" title={`${t('file.quick')}  (${keyLabel('file.quick')})`} aria-label={t('file.quick')} onClick={() => run('file.quick')}><Icon name="plus" /></button>
    </div>
  )
}

/* ---- status bar ---- */

function state(s: App, t: ReturnType<typeof useT>): [string, string] {
  if (s.building) return ['busy', t('building')]
  if (s.debug === 'paused') return ['paused', t('paused', s.frames[s.frame]?.line ?? '')]
  if (s.debug !== 'off') return ['live', t('debugging')]
  if (s.running) return ['live', t('running')]
  return ['idle', s.saved ? t('savedAs', s.saved) : t('ready')]
}
const ENCODINGS = { 'utf-8': 'UTF-8', 'utf-8-bom': 'UTF-8 BOM', 'windows-1250': 'Windows-1250' }
const above = (e: React.MouseEvent, items: ContextItem[]) => { const r = e.currentTarget.getBoundingClientRect(); set({ context: { x: r.left, y: r.top - 12 - items.length * 32, items } }) }
export function StatusBar() {
  const t = useT()
  const s = useApp()
  const [kind, text] = state(s, t)
  const doc = s.docs.find((d) => d.path === s.active)
  const list = a.problems(s)
  const errors = list.filter((d) => d.severity === 'error').length
  const warns = list.length - errors
  return (
    <footer className={`status ${kind}`}>
      <span className="state" role="status"><i />{text}</span>
      <button onClick={() => a.show('problems')} title={t('problems')}><span>{t('errors', errors)}</span><span>{t('warningsN', warns)}</span></button>
      <span className="grow" />
      {s.update && !s.settings.examMode && <button className="update" disabled={s.updating !== null} onClick={() => void a.getUpdate()}>{s.updating === null ? t('updateShort', s.update) : t('updateLoading', s.updating)}</button>}
      {s.settings.examMode && <button className="exam" title={t('examNote')} onClick={() => run(s.settings.exam ? 'exam.open' : 'view.exam')}>{t('examOn')}</button>}
      {doc && <span>{t('line', s.cursor.line, s.cursor.col)}</span>}
      {doc && <button disabled={doc.readOnly} title={t('encoding')} data-status="encoding" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => above(e, (['utf-8', 'utf-8-bom', 'windows-1250'] as const).map((x) => ({ label: ENCODINGS[x], checked: doc.encoding === x, run: () => void a.changeFormat(doc.path, { encoding: x }) })))}>{ENCODINGS[doc.encoding]}</button>}
      {doc && <button disabled={doc.readOnly} title={t('eolTitle')} data-status="eol" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => above(e, ([['\r\n', 'eolWin'], ['\n', 'eolUnix']] as const).map(([x, l]) => ({ label: t(l), checked: doc.eol === x, run: () => void a.changeFormat(doc.path, { eol: x }) })))}>{doc.eol === '\r\n' ? 'CRLF' : 'LF'}</button>}
      {!s.settings.examMode && s.tools?.ok && s.lsp === 'off' && s.ready && <span>{t('hintsOff')}</span>}
      <button onClick={() => set({ dialog: { kind: 'settings' } })} className={s.tools && !s.tools.ok ? 'warn' : ''}>{!s.tools ? '…' : s.tools.ok ? `${s.tools.kind === 'gcc' ? 'GCC' : 'Clang'} ${s.tools.version}` : t('noCompiler')}</button>
    </footer>
  )
}

export function Context() {
  const c = useApp((s) => s.context)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!c) return
    const before = document.activeElement as HTMLElement | null
    const off = (e: Event) => {
      if (!(e instanceof KeyboardEvent)) return void (ref.current?.contains(e.target as Node) || set({ context: null }))
      const items = [...ref.current!.querySelectorAll<HTMLElement>('.menu-item:not(:disabled)')]
      const i = items.indexOf(document.activeElement as HTMLElement)
      if (e.key === 'ArrowDown') items[(i + 1) % items.length]?.focus()
      else if (e.key === 'ArrowUp') items[(i <= 0 ? items.length : i) - 1]?.focus()
      else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) {
        before?.focus()
        items[i].click()
      } else if (/^(Shift|Control|Alt|Meta)$/.test(e.key)) return
      else {
        // Escape closes the menu; any other key closes it and does its usual job.
        before?.focus()
        set({ context: null })
        if (e.key !== 'Escape') return
      }
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('mousedown', off, true)
    window.addEventListener('keydown', off, true)
    window.addEventListener('blur', off)
    const r = ref.current!.getBoundingClientRect()
    ref.current!.style.left = `${Math.max(4, Math.min(c.x, innerWidth - r.width - 6))}px`
    ref.current!.style.top = `${Math.max(4, Math.min(c.y, innerHeight - r.height - 6))}px`
    return () => {
      window.removeEventListener('mousedown', off, true)
      window.removeEventListener('keydown', off, true)
      window.removeEventListener('blur', off)
    }
  }, [c])
  if (!c) return null
  return (
    <div className="popup context" role="menu" ref={ref}>
      {c.items.map((x, i) => x.separator ? <hr key={i} /> : (
        <button key={i} role="menuitem" className={`menu-item${x.danger ? ' danger' : ''}`} disabled={x.disabled} onMouseDown={(e) => e.preventDefault()} onClick={() => { set({ context: null }); x.run?.() }}>
          {c.items.some((y) => y.icon || y.checked !== undefined) && <span className="menu-check">{x.icon ? <Icon name={x.icon} /> : x.checked && <Icon name="checked" />}</span>}<span>{x.label}</span>{x.key && <kbd>{x.key}</kbd>}
        </button>
      ))}
    </div>
  )
}

export function Toast() {
  const x = useApp((s) => s.toast)
  if (!x) return null
  return (
    <div className={`toast ${x.kind}`} role={x.kind === 'error' ? 'alert' : 'status'} key={x.id}>
      <span>{x.text}</span>
      {x.action && <button onClick={() => { set({ toast: null }); x.action!.run() }}>{x.action.label}</button>}
      <button className="x" aria-label="×" onClick={() => set({ toast: null })}><Icon name="close" /></button>
    </div>
  )
}
