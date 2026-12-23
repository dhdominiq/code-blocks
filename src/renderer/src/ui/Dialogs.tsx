import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { classFiles, TEMPLATES } from '../../../shared/templates'
import { isCode, isHeader, type ProjectChange, type Settings } from '../../../shared/types'
import { COPYRIGHT, VERSION } from '../about'
import * as a from '../actions'
import { api, dirname, joinPath, validName } from '../api'
import { COMMANDS, currentProject, keyLabel, run } from '../commands'
import { focus as focusEditor, goTo } from '../editor'
import { useT, type Key } from '../i18n'
import { get, set, targetOf, toast, useApp, type Sym } from '../store'
import { ExamResultDialog, ExamSetup } from './Exam'
import { Icon, Logo, type IconName } from './Icon'
import { SaveDialog } from './Save'
import { Launcher } from './Start'

const close = () => set({ dialog: null })

export function Modal({ children, onClose, className = '', label }: { children: ReactNode; onClose: () => void; className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const box = ref.current!
    if (!box.contains(document.activeElement)) (box.querySelector<HTMLElement>('[data-first], input:not([type=checkbox]), select, .btn') ?? box).focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      } else if (e.key === 'Tab') {
        const f = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea')].filter((x) => x.offsetParent)
        const edge = e.shiftKey ? f[0] : f.at(-1)
        if (document.activeElement === edge || !box.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? f.at(-1) : f[0])?.focus()
        }
      }
    }
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      // Something else may already have taken the focus on purpose, such as a newly opened file.
      if (document.activeElement === document.body && prev?.isConnected) prev.focus()
    }
  }, [])
  return <div className="veil" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={label} ref={ref} tabIndex={-1}>{children}</div></div>
}

export function Dialogs() {
  const d = useApp((s) => s.dialog)
  const q = useApp((s) => s.ask)
  // Every opening starts with a fresh form.
  const opened = useRef({ d, n: 0 })
  if (opened.current.d !== d) opened.current = { d, n: opened.current.n + 1 }
  return (
    <>
      {d?.kind === 'new' && <NewDialog key={opened.current.n} tab={d.tab} template={d.template} />}
      {d?.kind === 'settings' && <SettingsDialog key={opened.current.n} first={d.tab} />}
      {d?.kind === 'options' && <Options file={d.file} />}
      {d?.kind === 'palette' && <Palette key={opened.current.n} mode={d.mode} />}
      {d?.kind === 'start' && <Launcher />}
      {d?.kind === 'save' && <SaveDialog key={opened.current.n} from={d.from} why={d.why} done={d.done} />}
      {d?.kind === 'exam' && <ExamSetup />}
      {d?.kind === 'examResult' && <ExamResultDialog result={d.result} />}
      {d?.kind === 'about' && <About />}
      {d?.kind === 'shortcuts' && <Shortcuts />}
      {q && <AskDialog key={q.title} />}
    </>
  )
}

function AskDialog() {
  const q = useApp((s) => s.ask)!
  const [value, setValue] = useState(q.input?.value ?? '')
  const bad = q.input?.check?.(value) ?? null
  const main = q.buttons.find((b) => b.kind === 'primary')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    // Select the name without its extension, ready to be typed over.
    const dot = value.lastIndexOf('.')
    input.current?.setSelectionRange(0, dot > 0 ? dot : value.length)
  }, [])
  return (
    <Modal onClose={() => q.done('cancel', value)} className="ask" label={q.title}>
      <form onSubmit={(e) => { e.preventDefault(); if (!bad && main) q.done(main.id, value) }}>
        <h2>{q.title}</h2>
        {q.note && <p>{q.note}</p>}
        {q.input && <input ref={input} data-first value={value} placeholder={q.input.hint} onChange={(e) => setValue(e.target.value)} aria-label={q.title} />}
        {bad && value !== q.input?.value && <p className="bad">{bad}</p>}
        <div className="actions">{q.buttons.map((b) => <button key={b.id} type={b === main ? 'submit' : 'button'} className={`btn ${b.kind ?? ''}`} disabled={b === main && !!bad} onClick={b === main ? undefined : () => q.done(b.id, value)}>{b.label}</button>)}</div>
      </form>
    </Modal>
  )
}

/* ---- new ---- */

type NewTab = 'program' | 'project' | 'file' | 'class'
const NEW: [NewTab, Key, Key, IconName][] = [['program', 'program', 'programNote', 'cpp'], ['project', 'project', 'projectNote', 'project'], ['file', 'plainFile', 'fileNote', 'newFile'], ['class', 'klass', 'classNote', 'class']]

function NewDialog({ tab: first = 'program', template = 'hello' }: { tab?: NewTab; template?: string }) {
  const t = useT()
  const lang = useApp((s) => s.settings.lang)
  const work = useApp((s) => s.settings.workFolder)
  const folder = useApp((s) => s.folder)
  const project = currentProject()
  const [tab, setTab] = useState<NewTab>(first)
  const [tpl, setTpl] = useState(template)
  const [names, setNames] = useState<Partial<Record<NewTab, string>>>({})
  const [dirs, setDirs] = useState<Partial<Record<NewTab, string>>>({})
  const [busy, setBusy] = useState(false)
  const x = TEMPLATES.find((y) => y.id === tpl)!
  const pl = lang === 'pl' ? 0 : 1
  const defaults: Record<NewTab, string> = { program: ['program', 'program'][pl], project: ['MojProjekt', 'MyProject'][pl], file: ['nowy.cpp', 'new.cpp'][pl], class: ['MojaKlasa', 'MyClass'][pl] }
  const name = names[tab] ?? defaults[tab]
  const inProject = (tab === 'file' || tab === 'class') && !!project
  const dir = dirs[tab] ?? (inProject ? project!.dir : tab === 'project' ? work : (folder ?? work))
  const okName = tab === 'class' ? /^[A-Za-z_]\w*$/.test(name) : validName(name)
  const submit = async () => {
    if (!okName || busy) return
    setBusy(true)
    const mine = get().dialog
    let done = false
    if (tab === 'project') done = await a.createProject(dir, name.trim(), x.lang, x.code(lang))
    else if (tab === 'program') {
      const n = /\.(c|cpp|cc|cxx)$/i.test(name.trim()) ? name.trim() : `${name.trim()}.${x.lang}`
      done = await a.createFiles(dir, [{ name: n, text: x.code(lang) }], null)
    } else if (tab === 'file') {
      const n = /\.[^.]+$/.test(name.trim()) ? name.trim() : `${name.trim()}.cpp`
      const guard = n.replace(/[^A-Za-z0-9]/g, '_').toUpperCase()
      done = await a.createFiles(dir, [{ name: n, text: isHeader(n) ? `#ifndef ${guard}\n#define ${guard}\n\n\n\n#endif // ${guard}\n` : '' }], project)
    } else {
      const c = classFiles(name, lang)
      done = await a.createFiles(dir, [{ name: `${name}.h`, text: c.header }, { name: `${name}.cpp`, text: c.source }], project)
    }
    setBusy(false)
    // Creating can take a while; another dialog may have been opened since.
    if (done && get().dialog === mine) {
      close()
      // Start typing at once, without a click.
      setTimeout(focusEditor)
    }
  }
  return (
    <Modal onClose={close} className="new" label={t('newTitle')}>
      <form onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <h2>{t('newTitle')}</h2>
        <div className="kinds" role="tablist">
          {NEW.map(([id, label, note, icon]) => <button type="button" key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} data-new={id}><Icon name={icon} size={20} /><strong>{t(label)}</strong><small>{t(note)}</small></button>)}
        </div>
        {(tab === 'program' || tab === 'project') && (
          <fieldset><legend>{t('startFrom')}</legend>
            <div className="templates">{TEMPLATES.map((y) => <button type="button" key={y.id} aria-pressed={tpl === y.id} onClick={() => setTpl(y.id)} data-template={y.id}><strong>{y.title[pl]}</strong><small>{y.note[pl]}</small></button>)}</div>
          </fieldset>
        )}
        <div className="form">
          <label>{tab === 'class' ? t('className') : t('name')}<input data-first value={name} onChange={(e) => setNames({ ...names, [tab]: e.target.value })} onFocus={(e) => e.target.select()} spellCheck={false} /></label>
          {!okName && <p className="bad">{t('badName')}</p>}
          <label>{t('where')}<span className="field"><input readOnly value={tab === 'project' ? joinPath(dir, name) : dir} title={dir} tabIndex={-1} />
            <button type="button" className="btn" onClick={async () => { const [d] = await api.openDialog('folder', dir); if (d) setDirs({ ...dirs, [tab]: d }) }}>{t('change')}</button></span></label>
          {okName && <p className="hint">{t('willCreate', tab === 'project' ? joinPath(dir, name.trim(), `${name.trim()}.cbp`) : tab === 'class' ? `${name}.h, ${name}.cpp` : /\.[^.]+$/.test(name.trim()) ? name.trim() : `${name.trim()}.${tab === 'program' ? x.lang : 'cpp'}`)}</p>}
          {inProject && <p className="hint">{t('addTo', project!.title)}</p>}
        </div>
        <div className="actions"><button type="button" className="btn" onClick={close}>{t('cancel')}</button><button className="btn primary" disabled={!okName || busy}>{t('create')}</button></div>
      </form>
    </Modal>
  )
}

/* ---- settings ---- */

function Switch({ k, label, note, disabled }: { k: keyof Settings; label: string; note?: string; disabled?: boolean }) {
  const on = useApp((s) => s.settings[k] as boolean)
  return <label className="switch"><span>{label}{note && <small>{note}</small>}</span><input type="checkbox" role="switch" disabled={disabled} checked={on} onChange={(e) => void a.changeSettings({ [k]: e.target.checked })} data-setting={k} /><i /></label>
}
function Pick({ k, label, items }: { k: keyof Settings; label: string; items: [string | number, string][] }) {
  const v = useApp((s) => s.settings[k] as string | number)
  return <label className="pick"><span>{label}</span><select value={v} data-setting={k} onChange={(e) => void a.changeSettings({ [k]: typeof v === 'number' ? Number(e.target.value) : e.target.value })}>{items.map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select></label>
}
const CPP: [string, string][] = [['gnu++11', 'C++11'], ['gnu++14', 'C++14'], ['gnu++17', 'C++17'], ['gnu++20', 'C++20'], ['gnu++23', 'C++23']]
const C: [string, string][] = [['gnu89', 'C89'], ['gnu99', 'C99'], ['gnu11', 'C11'], ['gnu17', 'C17']]

export function InstallHelp() {
  const t = useT()
  const tools = useApp((s) => s.tools)
  const [busy, setBusy] = useState(false)
  if (!tools || tools.ok) return null
  return (
    <div className="install" role="alert">
      <Icon name="warn" size={20} />
      <div>
        <strong>{t('noCompiler')}</strong>
        <p>{tools.platform === 'darwin' ? t('installMacNote') : tools.platform === 'win32' ? t('installWin') : t('installLinux')}</p>
        {tools.platform === 'linux' && <button className="cmd" onClick={() => { void navigator.clipboard.writeText(tools.installHint); toast(t('copied')) }}><code>{tools.installHint}</code></button>}
        <div className="actions left">
          {tools.platform === 'darwin' && <button className="btn primary" onClick={() => void api.installCompiler()}>{t('installMac')}</button>}
          <button className="btn" disabled={busy} onClick={async () => { setBusy(true); await a.refreshTools(); setBusy(false) }}>{t('checkAgain')}</button>
        </div>
      </div>
    </div>
  )
}

/** Free text; saved when the field is left or Enter is pressed. */
function TextRow({ k, label, note, hint }: { k: 'defines' | 'extraFlags' | 'linkLibs' | 'programArgs'; label: string; note?: string; hint: string }) {
  const now = useApp((s) => s.settings[k])
  const [v, setV] = useState(now)
  const save = () => v !== now && void a.changeSettings({ [k]: v.trim() })
  return <label className="text-row"><span>{label}{note && <small>{note}</small>}</span><input value={v} placeholder={hint} spellCheck={false} data-setting={k} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && save()} /></label>
}

type SettingsTab = 'look' | 'editor' | 'compiler' | 'run'
const SETTINGS: [SettingsTab, Key, IconName][] = [['look', 'look', 'look'], ['editor', 'editor', 'edit'], ['compiler', 'compiler', 'build'], ['run', 'runTab', 'console']]
let lastTab: SettingsTab = 'look'

function SettingsDialog({ first }: { first?: SettingsTab }) {
  const t = useT()
  const tools = useApp((s) => s.tools)
  const custom = useApp((s) => s.settings.compilerPath)
  const work = useApp((s) => s.settings.workFolder)
  const inExam = useApp((s) => !!s.settings.exam)
  const [tab, setTab] = useState<SettingsTab>(first ?? (tools && !tools.ok ? 'compiler' : lastTab))
  lastTab = tab
  return (
    <Modal onClose={close} className="settings" label={t('settings')}>
      <div className="modal-head"><h2>{t('settings')}</h2><button className="mini" aria-label={t('close')} onClick={close}><Icon name="close" /></button></div>
      <div className="settings-main">
        <div className="settings-tabs" role="tablist" aria-orientation="vertical">
          {SETTINGS.map(([id, label, icon]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} data-settings={id}><Icon name={icon} />{t(label)}</button>)}
        </div>
        <div className="settings-body" role="tabpanel">
          {tab === 'look' && <>
            <Pick k="lang" label={t('language')} items={[['pl', 'Polski'], ['en', 'English']]} />
            <Pick k="theme" label={t('theme')} items={[['system', t('system')], ['light', t('light')], ['dark', t('dark')]]} />
            <Pick k="codeColors" label={t('codeColors')} items={[['ceplus', 'CePlus'], ['classic', t('likeCodeBlocks')]]} />
            <Pick k="codeFont" label={t('codeFont')} items={[['jetbrains', 'JetBrains Mono'], ['system', t('systemFont')], ['courier', 'Courier New']]} />
            <Pick k="startScreen" label={t('startScreen')} items={[['ask', t('startAsk')], ['last', t('startLast')]]} />
            <Pick k="fontSize" label={t('fontSize')} items={[...new Set([11, 12, 13, 14, 15, 16, 18, 20, 24, 28, useApp.getState().settings.fontSize])].sort((x, y) => x - y).map((n) => [n, `${n}`])} />
          </>}
          {tab === 'editor' && <>
            <Switch k="examMode" label={t('view.exam')} note={t('examNote')} disabled={inExam} />
            <Switch k="suggestions" label={t('suggestions')} />
            <Switch k="liveErrors" label={t('liveErrors')} />
            <Switch k="autoSave" label={t('autoSave')} />
            <Switch k="formatOnSave" label={t('formatOnSave')} />
            <Pick k="braceStyle" label={t('braces')} items={[['newline', t('newline')], ['sameline', t('sameline')]]} />
            <Pick k="tabSize" label={t('tabSize')} items={[[2, '2'], [4, '4'], [8, '8']]} />
            <Switch k="lineNumbers" label={t('lineNumbers')} />
            <Switch k="showSpaces" label={t('showSpaces')} />
            <Switch k="wordWrap" label={t('wordWrap')} />
            <Switch k="minimap" label={t('minimap')} />
          </>}
          {tab === 'compiler' && <>
            <InstallHelp />
            {tools?.ok && <div className="pick"><span>{t('foundCompiler')}<small>{tools.kind === 'gcc' ? 'GCC' : 'Clang'} {tools.version} · {tools.cxx}</small></span>
              <span className="btns">{custom && <button className="btn small" onClick={() => void a.changeSettings({ compilerPath: '' })}>{t('automatic')}</button>}<button className="btn small" onClick={async () => { const [f] = await api.openDialog('compiler'); if (f) void a.changeSettings({ compilerPath: f }) }}>{t('chooseCompiler')}</button></span></div>}
            <Pick k="cppStandard" label={t('cppStandard')} items={CPP} />
            <Pick k="cStandard" label={t('cStandard')} items={C} />
            <Pick k="warnings" label={t('warnings')} items={[['off', t('warnOff')], ['normal', `${t('warnNormal')} (-Wall)`], ['strict', `${t('warnStrict')} (-Wall -Wextra)`]]} />
            <Switch k="optimize" label={`${t('optimizeAll')} (-O2)`} note={t('optimizeNote')} />
            {tools?.platform !== 'win32' && <Switch k="sanitize" label={t('sanitize')} />}
            <TextRow k="extraFlags" label={t('extraFlags')} hint="-Wshadow -pedantic" />
            <TextRow k="defines" label={t('defines')} hint="DEBUG MAX=100" />
            <TextRow k="linkLibs" label={t('linkLibs')} note={t('linkLibsNote')} hint="m pthread" />
            <p className="hint">{t('defaultsNote')}</p>
          </>}
          {tab === 'run' && <>
            <TextRow k="programArgs" label={t('args')} note={t('argsNote')} hint="dane.txt 10" />
            <div className="pick"><span>{t('workFolder')}<small>{work}</small></span><button className="btn small" onClick={async () => { const [d] = await api.openDialog('folder', work); if (d) void a.changeSettings({ workFolder: d }) }}>{t('change')}</button></div>
          </>}
        </div>
      </div>
    </Modal>
  )
}

/* ---- project options ---- */

const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)
const std = (flags: string[], cpp: boolean) => flags.findLast((f) => /^-std=/.test(f) && /\+\+/.test(f) === cpp)?.slice(5) ?? ''

function Options({ file }: { file: string }) {
  const t = useT()
  const p = useApp((s) => s.projects.find((x) => x.file === file))
  const chosen = useApp((s) => s.target)
  const [target, setTarget] = useState(p ? targetOf(p, chosen) : '')
  const tg = p?.targets.find((x) => x.name === target)
  const [c, setC] = useState<ProjectChange>({})
  if (!p || !tg) return null
  const all = [...p.compiler, ...tg.compiler]
  const known = (f: string) => /^-(std=|Wall$|Wextra$|w$|pedantic$|Wpedantic$|O(\d|s|g|fast)?$|g$|fexceptions$|ansi$)/.test(f)
  const now = {
    standard: std(all, true), cStandard: std(all, false),
    warnings: all.includes('-w') ? 'off' : all.includes('-Wextra') ? 'strict' : 'normal', optimize: tg.compiler.find((f) => /^-O/.test(f)) ?? '',
    libs: p.libs.join(', '), includeDirs: p.includeDirs.join(', '), extra: p.compiler.filter((f) => !known(f)).join(', '), args: tg.args, workingDir: tg.workingDir
  }
  const val = (k: keyof ProjectChange) => { const v = c[k] ?? now[k]; return Array.isArray(v) ? v.join(', ') : (v as string) }
  const text = (k: 'libs' | 'includeDirs' | 'extra') => <input value={val(k)} spellCheck={false} onChange={(e) => setC({ ...c, [k]: e.target.value.split(',').map((x, i) => (i ? x.replace(/^ /, '') : x)) })} />
  const pick = (k: 'standard' | 'cStandard' | 'warnings' | 'optimize', items: [string, string][]) => {
    const v = val(k)
    return <select value={v} onChange={(e) => setC({ ...c, [k]: e.target.value })}>{!items.some(([x]) => x === v) && <option value={v}>{v}</option>}{items.map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select>
  }
  const flat = (l: [string, string][]) => l.flatMap(([v, n]): [string, string][] => [[v.replace('gnu', 'c'), n], [v, `${n} (GNU)`]])
  const submit = async () => {
    const change = { ...c }
    for (const k of ['libs', 'includeDirs', 'extra'] as const) if (change[k]) change[k] = list(change[k]!.join(','))
    await a.updateProject(file, target, change)
    close()
  }
  return (
    <Modal onClose={close} className="options" label={t('projectOptions')}>
      <form onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <h2>{t('projectOptions')}: {p.title}</h2>
        <div className="form two">
          <label>{t('cppStandard')}{pick('standard', [['', t('optDefault')], ...flat(CPP)])}</label>
          <label>{t('cStandard')}{pick('cStandard', [['', t('optDefault')], ...flat(C)])}</label>
          <label>{t('warnings')}{pick('warnings', [['off', t('warnOff')], ['normal', t('warnNormal')], ['strict', t('warnStrict')]])}</label>
          <label>{t('libs')}{text('libs')}<small>{t('commaNote')}</small></label>
          <label>{t('includeDirs')}{text('includeDirs')}<small>{t('commaNote')}</small></label>
          <label>{t('extraFlags')}{text('extra')}<small>{t('commaNote')}</small></label>
        </div>
        <h3>{t('target')} <select value={target} onChange={(e) => { setTarget(e.target.value); setC(({ optimize: _o, args: _a, workingDir: _w, ...rest }) => rest) }}>{p.targets.map((x) => <option key={x.name}>{x.name}</option>)}</select></h3>
        <div className="form two">
          <label>{t('optimize')}{pick('optimize', [['', t('optNone')], ['-O2', t('optOn')]])}</label>
          <label>{t('args')}<input value={val('args')} spellCheck={false} onChange={(e) => setC({ ...c, args: e.target.value })} /></label>
          <label>{t('workingDir')}<input value={val('workingDir')} spellCheck={false} onChange={(e) => setC({ ...c, workingDir: e.target.value })} /><small>{t('workingDirNote')}</small></label>
        </div>
        <div className="actions"><button type="button" className="btn" onClick={close}>{t('cancel')}</button><button className="btn primary">{t('apply')}</button></div>
      </form>
    </Modal>
  )
}

/* ---- palette, shortcuts, about ---- */

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l')
function Palette({ mode }: { mode?: 'files' | 'symbols' }) {
  const t = useT()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const s = useApp()
  const [near, setNear] = useState<string[]>([])
  useEffect(() => { if (mode === 'files' && s.folder) api.listDir(s.folder).then((l) => setNear(l.filter((e) => !e.dir).map((e) => e.path)), () => null) }, [])
  const rows = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean)
    const fits = (r: { label: string }) => words.every((w) => plain(r.label).includes(w))
    if (mode === 'files') return [...new Set([...s.docs.map((d) => d.path), ...s.projects.flatMap((p) => p.units.map((u) => u.path)), ...near.filter((p) => isCode(p) || /\.(txt|cbp|workspace)$/i.test(p)), ...s.recent])]
      .map((p) => ({ label: p.split(/[\\/]/).pop()!, note: dirname(p), key: '', run: () => void a.openPath(p) })).filter(fits).slice(0, 60)
    if (mode === 'symbols') {
      const walk = (l: Sym[]): Sym[] => l.flatMap((x) => [x, ...([6, 9, 12].includes(x.kind) ? [] : walk(x.children))])
      return walk(s.symbols).map((x) => ({ label: x.name, note: x.detail, key: `${x.line}`, run: () => goTo(x.line) })).filter(fits)
    }
    const files = q ? [...new Set([...s.projects.flatMap((p) => p.units.map((u) => u.path)), ...s.recent])].filter(isCode).map((p) => ({ label: p.split(/[\\/]/).pop()!, note: dirname(p), key: '', run: () => void a.openPath(p) })) : []
    const cmds = COMMANDS.filter((c) => c.id !== 'view.palette' && (!c.on || c.on(s))).map((c) => ({ label: t(c.id), note: '', key: keyLabel(c.id), run: () => run(c.id) }))
    return [...cmds, ...files].filter(fits).slice(0, 60)
  }, [q, s, near])
  const title = t(mode === 'files' ? 'search.goFile' : mode === 'symbols' ? 'search.goFunction' : 'view.palette')
  const hint = t(mode === 'files' ? 'fileFilter' : mode === 'symbols' ? 'symbolFilter' : 'palettePlaceholder')
  const at = Math.min(i, rows.length - 1)
  const go = (n: number) => { const r = rows[n]; close(); setTimeout(() => r?.run()) }
  return (
    <Modal onClose={close} className="palette" label={title}>
      <input data-first value={q} placeholder={hint} aria-label={hint} role="combobox" aria-expanded="true" aria-controls="palette-list" onChange={(e) => { setQ(e.target.value); setI(0) }}
        onKeyDown={(e) => {
          if (!rows.length) return
          if (e.key === 'ArrowDown') setI((at + 1) % rows.length)
          else if (e.key === 'ArrowUp') setI((at - 1 + rows.length) % rows.length)
          else if (e.key === 'Enter') go(at)
          else return
          e.preventDefault()
        }} />
      <div className="palette-list" role="listbox" id="palette-list">{rows.map((r, n) => <button key={n} role="option" tabIndex={-1} aria-selected={n === at} ref={(el) => { if (n === at) el?.scrollIntoView({ block: 'nearest' }) }} onClick={() => go(n)}><span>{r.label}</span>{r.note && <small>{r.note}</small>}<kbd>{r.key}</kbd></button>)}{!rows.length && <p className="empty">{t('noResults')}</p>}</div>
    </Modal>
  )
}

function Shortcuts() {
  const t = useT()
  return (
    <Modal onClose={close} className="shortcuts" label={t('help.shortcuts')}>
      <div className="modal-head"><h2>{t('help.shortcuts')}</h2><button className="mini" aria-label={t('close')} onClick={close}><Icon name="close" /></button></div>
      <div className="keys">{COMMANDS.filter((c) => keyLabel(c.id)).map((c) => <div key={c.id}><span>{t(c.id)}</span><kbd>{keyLabel(c.id)}</kbd></div>)}</div>
    </Modal>
  )
}

function About() {
  const t = useT()
  const tools = useApp((s) => s.tools)
  return (
    <Modal onClose={close} className="about" label={t('help.about')}>
      <Logo size={72} /><h2>{VERSION}</h2><p className="about-by">{COPYRIGHT}</p><p>{t('aboutText')}</p>
      {tools?.ok && <small>{tools.kind === 'gcc' ? 'GCC' : 'Clang'} {tools.version}</small>}
      <div className="actions"><button className="btn primary" onClick={close}>{t('close')}</button></div>
    </Modal>
  )
}
