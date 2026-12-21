import { useEffect, useMemo, useState } from 'react'
import * as a from '../actions'
import { api, basename } from '../api'
import * as ed from '../editor'
import { useT } from '../i18n'
import { ask, set, useApp, type ContextItem, type SideTab, type Sym } from '../store'
import { isCode, isHeader, isSource, type DirEntry, type Project, type SearchHit, type SearchQuery } from '../../../shared/types'
import { Learn } from './Learn'
import { FileIcon, Icon, type IconName } from './Icon'

const TABS: [SideTab, IconName][] = [['files', 'files'], ['symbols', 'symbols'], ['search', 'search'], ['learn', 'learn']]

export function Side() {
  const t = useT()
  const side = useApp((s) => s.side)
  return (
    <aside className="side">
      <div className="side-tabs" role="tablist">
        {TABS.map(([id, icon]) => (
          <button key={id} role="tab" aria-selected={side === id} onClick={() => set({ side: id })} data-side={id} title={t(id)} aria-label={t(id)}><Icon name={icon} tone="blue" size={18} /><span>{t(id)}</span></button>
        ))}
      </div>
      <div className="side-body">{side === 'files' ? <Files /> : side === 'symbols' ? <Symbols /> : side === 'search' ? <Search /> : <Learn />}</div>
    </aside>
  )
}

const menu = (e: React.MouseEvent, items: ContextItem[]) => {
  e.preventDefault()
  e.stopPropagation()
  set({ context: { x: e.clientX, y: e.clientY, items } })
}

function Files() {
  const t = useT()
  const projects = useApp((s) => s.projects)
  const folder = useApp((s) => s.folder)
  return (
    <>
      <h3>{t('projects')}</h3>
      {projects.length ? projects.map((p) => <ProjectNode key={p.file} p={p} />) : <p className="empty">{t('noProject')}</p>}
      {folder && <><h3 title={folder}>{t('folder')}: {basename(folder)}</h3><Folder path={folder} depth={0} /></>}
    </>
  )
}

function ProjectNode({ p }: { p: Project }) {
  const t = useT()
  const current = useApp((s) => s.activeProject === p.file)
  const active = useApp((s) => s.active)
  const [open, setOpen] = useState(true)
  const groups = [
    [t('sources'), p.units.filter((u) => isSource(u.name))], [t('headers'), p.units.filter((u) => isHeader(u.name))], [t('others'), p.units.filter((u) => !isCode(u.name))]
  ] as const
  const items: ContextItem[] = [
    ...(current ? [] : [{ label: t('setActive'), run: () => set({ activeProject: p.file }) }]),
    { label: t('project.addNew'), run: () => { set({ activeProject: p.file, dialog: { kind: 'new', tab: 'file' } }) } },
    { label: t('project.addExisting'), run: () => void a.addExisting(p.file) },
    { label: t('project.options'), run: () => set({ dialog: { kind: 'options', file: p.file } }) },
    { separator: true }, { label: t('reveal'), run: () => void api.reveal(p.file) }, { label: t('project.close'), run: () => void a.closeProject(p.file) }
  ]
  return (
    <div className="project">
      <div className={`row head${current ? ' current' : ''}`} onContextMenu={(e) => menu(e, items)}>
        <button className="grow" aria-expanded={open} onClick={() => setOpen(!open)}><span className={`twist${open ? ' open' : ''}`}><Icon name="chevron" size={14} /></span><Icon name="project" tone="blue" size={17} /><span>{p.title}</span></button>
        <button className="mini" aria-label={t('more')} title={t('more')} onClick={(e) => menu(e, items)}><Icon name="more" size={16} /></button>
      </div>
      {open && groups.map(([label, units]) => units.length > 0 && (
        <div key={label} role="group" aria-label={label}>
          <div className="group-label">{label}</div>
          {units.map((u) => (
            <button key={u.name} className={`row file${u.path === active ? ' active' : ''}`} title={u.path} onClick={() => void a.openPath(u.path)}
              onContextMenu={(e) => menu(e, [
                { label: t('open'), run: () => void a.openPath(u.path) }, { label: t('rename'), run: () => void a.renamePath(u.path) }, { label: t('reveal'), run: () => void api.reveal(u.path) },
                { separator: true }, { label: t('removeFromProject'), run: () => void a.removeUnit(p.file, u.name) }, { label: t('deleteFile'), danger: true, run: () => void a.trashPath(u.path) }
              ])}><FileIcon path={u.name} /><span>{u.name}</span></button>
          ))}
        </div>
      ))}
    </div>
  )
}

function Folder({ path, depth }: { path: string; depth: number }) {
  const t = useT()
  const tick = useApp((s) => s.folderTick)
  const active = useApp((s) => s.active)
  const [list, setList] = useState<DirEntry[]>([])
  const [open, setOpen] = useState<Set<string>>(new Set())
  useEffect(() => {
    let on = true
    api.listDir(path).then((l) => on && setList(l), () => on && setList([]))
    return () => { on = false }
  }, [path, tick])
  // Compiled programs and object files would only clutter the list.
  const shown = list.filter((e) => e.dir || /\.(c|cc|cpp|cxx|h|hh|hpp|hxx|inl|txt|in|out|csv|md|cbp|workspace|dat)$/i.test(e.name))
  return (
    <div>
      {shown.map((e) => e.dir ? (
        <div key={e.path}>
          <button className="row file" style={{ paddingLeft: 14 + depth * 14 }} aria-expanded={open.has(e.path)}
            onClick={() => setOpen((o) => { const n = new Set(o); if (!n.delete(e.path)) n.add(e.path); return n })}>
            <span className={`twist${open.has(e.path) ? ' open' : ''}`}><Icon name="chevron" size={13} /></span><Icon name="folder" tone="amber" size={16} /><span>{e.name}</span>
          </button>
          {open.has(e.path) && <Folder path={e.path} depth={depth + 1} />}
        </div>
      ) : (
        <button key={e.path} className={`row file${e.path === active ? ' active' : ''}`} style={{ paddingLeft: 14 + depth * 14 }} title={e.path} onClick={() => void a.openPath(e.path)}
          onContextMenu={(ev) => menu(ev, [
            { label: t('open'), run: () => void a.openPath(e.path) }, { label: t('rename'), run: () => void a.renamePath(e.path) }, { label: t('reveal'), run: () => void api.reveal(e.path) },
            { separator: true }, { label: t('deleteFile'), danger: true, run: () => void a.trashPath(e.path) }
          ])}><FileIcon path={e.name} /><span>{e.name}</span></button>
      ))}
    </div>
  )
}

const SYM: Record<number, [string, string]> = { 5: ['type', 'K'], 23: ['type', 'S'], 10: ['type', 'E'], 11: ['type', 'I'], 6: ['func', 'ƒ'], 9: ['func', 'ƒ'], 12: ['func', 'ƒ'], 8: ['var', 'p'], 13: ['var', 'x'], 14: ['var', 'c'], 22: ['var', 'e'], 3: ['ns', 'N'] }
function Symbols() {
  const t = useT()
  const list = useApp((s) => s.symbols)
  const line = useApp((s) => s.cursor.line)
  if (!list.length) return <p className="empty">{t('noSymbols')}</p>
  const flat: { s: Sym; d: number }[] = []
  const walk = (l: Sym[], d: number) => l.forEach((s) => {
    flat.push({ s, d })
    // Local variables of functions are noise in an overview.
    if (![6, 9, 12].includes(s.kind)) walk(s.children, d + 1)
  })
  walk(list, 0)
  const here = flat.findLast((x) => x.s.line <= line)
  return (
    <div className="symbols">
      {flat.map((x, i) => {
        const [cls, ch] = SYM[x.s.kind] ?? ['var', '·']
        return <button key={i} className={`row file${x === here ? ' active' : ''}`} style={{ paddingLeft: 12 + x.d * 14 }} onClick={() => ed.goTo(x.s.line)}><span className={`sym sym-${cls}`}>{ch}</span><span>{x.s.name}</span><small>{x.s.detail}</small></button>
      })}
    </div>
  )
}

let memory: SearchQuery & { by: string } = { text: '', matchCase: false, wholeWord: false, regex: false, by: '' }
function Search() {
  const t = useT()
  const [q, setQ] = useState(memory)
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [bad, setBad] = useState(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    memory = q
    if (!q.text) return setHits(null)
    let on = true
    const id = setTimeout(() => {
      a.findInFiles(q).then((h) => { if (on) { setHits(h); setBad(false) } }, () => { if (on) { setBad(true); setHits(null) } })
    }, 200)
    return () => { on = false; clearTimeout(id) }
  }, [q.text, q.matchCase, q.wholeWord, q.regex, tick])
  const groups = useMemo(() => {
    const m = new Map<string, SearchHit[]>()
    for (const h of hits ?? []) m.set(h.file, [...(m.get(h.file) ?? []), h])
    return [...m]
  }, [hits])
  const flag = (k: 'matchCase' | 'wholeWord' | 'regex', label: string) => <button className="flag" aria-pressed={q[k]} title={t(k)} aria-label={t(k)} onClick={() => setQ({ ...q, [k]: !q[k] })}>{label}</button>
  return (
    <div className="search">
      <div className="field"><input id="search-input" autoFocus placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')} value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && setTick(tick + 1)} />{flag('matchCase', 'Aa')}{flag('wholeWord', 'ab|')}{flag('regex', '.*')}</div>
      <div className="field"><input placeholder={t('replaceWith')} aria-label={t('replaceWith')} value={q.by} onChange={(e) => setQ({ ...q, by: e.target.value })} />
        <button className="btn small" disabled={!hits?.length} onClick={async () => {
          const r = await ask({ title: t('replaceQ', hits!.length, groups.length), note: t('replaceNote'), buttons: [{ id: 'cancel', label: t('cancel') }, { id: 'yes', label: t('replaceAll'), kind: 'primary' }] })
          if (r.id !== 'yes') return
          await a.replaceInFiles(q, q.by, groups.map(([f]) => f))
          setTick((n) => n + 1)
        }}>{t('replaceAll')}</button></div>
      {bad && <p className="empty">{t('badRegex')}</p>}
      {hits && <p className="count">{hits.length ? t('results', hits.length) : t('noResults')}</p>}
      {groups.map(([file, list]) => (
        <div key={file}>
          <div className="group-label" title={file}>{basename(file)}</div>
          {list.map((h, i) => {
            const cut = Math.max(0, h.col - 25)
            return <button key={i} className="row hit" onClick={() => void a.goToFile(h.file, h.line, h.col, h.length)}><b>{h.line}</b><code>{h.text.slice(cut, h.col - 1).trimStart()}<mark>{h.text.slice(h.col - 1, h.col - 1 + h.length)}</mark>{h.text.slice(h.col - 1 + h.length, h.col + 90)}</code></button>
          })}
        </div>
      ))}
    </div>
  )
}
