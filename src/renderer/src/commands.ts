import type { MenuDef, MenuItem } from '../../shared/types'
import * as a from './actions'
import { api, basename, dirname, isMac } from './api'
import * as ed from './editor'
import { t, type Key } from './i18n'
import { get, projectOf, set, targetOf, useApp, type App } from './store'

export interface Command {
  id: Key
  /** "Mod" is Ctrl, or Cmd on a Mac. The first shortcut is the one shown. */
  keys?: string[]
  /** Extra shortcuts used only on a Mac, where F-keys often need the fn key. The first is shown. */
  mac?: string[]
  run: () => unknown
  on?: (s: App) => boolean
  checked?: (s: App) => boolean
}
const hasFile = (s: App) => !!s.active
const canRun = (s: App) => !!a.subjectOf(s) && !s.building && s.debug === 'off'
const paused = (s: App) => s.debug === 'paused'

const bookmark = (dir: 1 | -1) => {
  const s = get()
  const list = s.bookmarks[s.active ?? ''] ?? []
  const next = dir > 0 ? (list.find((n) => n > s.cursor.line) ?? list[0]) : (list.findLast((n) => n < s.cursor.line) ?? list.at(-1))
  if (next) ed.goTo(next)
}
export const currentProject = (s = get()) => projectOf(s.active, s.projects) ?? s.projects.find((p) => p.file === s.activeProject) ?? null

const turnTab = (step: number) => {
  const s = get()
  const i = s.docs.findIndex((d) => d.path === s.active)
  const d = s.docs[(i + step + s.docs.length) % s.docs.length]
  if (d) { a.activate(d.path); ed.focus() }
}
/** Shortcuts that mean something else on a Mac. */
const pc = (...k: string[]) => (isMac ? undefined : k)
const noExam = (s: App) => !s.settings.exam

export const COMMANDS: Command[] = [
  { id: 'file.start', run: () => set({ dialog: { kind: 'start' } }), on: (s) => s.debug === 'off' && noExam(s) },
  { id: 'file.quick', keys: ['Mod+N'], run: () => a.quickProgram() },
  { id: 'file.new', keys: ['Mod+Shift+N'], run: () => set({ dialog: { kind: 'new' } }) },
  { id: 'file.open', keys: ['Mod+O'], run: async () => { for (const p of await api.openDialog('open', get().folder ?? undefined)) await a.openPath(p) } },
  { id: 'file.openFolder', run: async () => { const [d] = await api.openDialog('folder', get().folder ?? undefined); if (d) set({ folder: d, side: 'files', sideOpen: true }) } },
  { id: 'file.save', keys: ['Mod+S'], run: () => a.save(), on: hasFile },
  { id: 'file.saveAs', run: () => a.saveAs(), on: hasFile },
  { id: 'file.saveAll', keys: ['Mod+Shift+S'], run: () => a.saveAll(), on: hasFile },
  { id: 'file.close', keys: ['Mod+W'], run: () => { const p = get().active; if (p) void a.closeDocs([p]) }, on: hasFile },
  { id: 'file.closeAll', keys: ['Mod+Shift+W'], run: () => a.closeDocs(get().docs.map((d) => d.path)), on: hasFile },
  { id: 'file.reopen', keys: ['Mod+Shift+T'], run: () => { const [p, ...closed] = get().closed; if (p) { set({ closed }); void a.openPath(p) } }, on: (s) => s.closed.length > 0 },
  { id: 'file.reveal', run: () => { const p = get().active; if (p) void api.reveal(p) }, on: (s) => s.docs.some((d) => d.path === s.active && !d.draft) },
  { id: 'file.print', keys: ['Mod+P'], run: () => a.printFile(), on: hasFile },
  { id: 'file.quit', keys: pc('Ctrl+Q'), run: () => a.quit() },
  { id: 'file.settings', keys: ['Mod+,'], run: () => set({ dialog: { kind: 'settings' } }) },

  { id: 'edit.undo', run: () => ed.act('undo'), on: hasFile },
  { id: 'edit.redo', run: () => ed.act('redo'), on: hasFile },
  { id: 'edit.comment', keys: ['Mod+Shift+C', 'Mod+/'], run: () => ed.act('editor.action.commentLine'), on: hasFile },
  { id: 'edit.blockComment', keys: ['Mod+Shift+X'], run: () => ed.act('editor.action.blockComment'), on: hasFile },
  { id: 'edit.upper', run: () => ed.act('editor.action.transformToUppercase'), on: hasFile },
  { id: 'edit.lower', run: () => ed.act('editor.action.transformToLowercase'), on: hasFile },
  { id: 'edit.format', keys: ['Mod+Shift+I', 'Alt+Shift+F'], run: () => ed.act('editor.action.formatDocument'), on: (s) => hasFile(s) && s.lsp === 'on' },
  { id: 'edit.duplicate', keys: ['Mod+D'], run: () => ed.act('editor.action.copyLinesDownAction'), on: hasFile },
  { id: 'edit.deleteLine', keys: ['Mod+Shift+L'], run: () => ed.act('editor.action.deleteLines'), on: hasFile },
  { id: 'edit.moveUp', keys: ['Alt+Up'], run: () => ed.act('editor.action.moveLinesUpAction'), on: hasFile },
  { id: 'edit.moveDown', keys: ['Alt+Down'], run: () => ed.act('editor.action.moveLinesDownAction'), on: hasFile },
  { id: 'edit.nextOccurrence', keys: ['Mod+E'], run: () => ed.act('editor.action.addSelectionToNextFindMatch'), on: hasFile },
  { id: 'edit.rename', keys: ['Alt+N'], run: () => ed.act('editor.action.rename'), on: (s) => hasFile(s) && s.lsp === 'on' },
  { id: 'edit.swap', keys: ['F11'], run: () => a.swapHeader(), on: hasFile },
  { id: 'edit.bookmark', keys: ['Mod+B'], run: () => { const s = get(); if (s.active) ed.toggleBookmark(s.active, s.cursor.line) }, on: hasFile },
  { id: 'edit.nextBookmark', keys: ['Alt+PageDown'], run: () => bookmark(1), on: hasFile },
  { id: 'edit.prevBookmark', keys: ['Alt+PageUp'], run: () => bookmark(-1), on: hasFile },
  { id: 'edit.clearBookmarks', run: () => ed.clearBookmarks(), on: (s) => Object.values(s.bookmarks).some((l) => l.length) },
  { id: 'edit.complete', keys: ['Ctrl+Space'], run: () => ed.act('editor.action.triggerSuggest'), on: (s) => hasFile(s) && s.lsp === 'on' && !s.settings.examMode },
  { id: 'edit.trim', run: () => ed.act('editor.action.trimTrailingWhitespace'), on: hasFile },
  { id: 'edit.foldAll', run: () => ed.act('editor.foldAll'), on: hasFile },
  { id: 'edit.unfoldAll', run: () => ed.act('editor.unfoldAll'), on: hasFile },

  { id: 'search.find', keys: ['Mod+F'], run: () => ed.act('actions.find'), on: hasFile },
  { id: 'search.next', keys: ['F3'], run: () => ed.act('editor.action.nextMatchFindAction'), on: hasFile },
  { id: 'search.prev', keys: ['Shift+F3'], run: () => ed.act('editor.action.previousMatchFindAction'), on: hasFile },
  { id: 'search.replace', keys: ['Mod+R', 'Mod+H'], run: () => ed.act('editor.action.startFindReplaceAction'), on: hasFile },
  { id: 'search.files', keys: ['Mod+Shift+F'], run: () => { set({ side: 'search', sideOpen: true }); requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#search-input')?.select()) } },
  { id: 'search.line', keys: ['Mod+G'], run: () => ed.act('editor.action.gotoLine'), on: hasFile },
  { id: 'search.goFile', keys: ['Alt+G'], run: () => set({ dialog: { kind: 'palette', mode: 'files' } }) },
  { id: 'search.goFunction', keys: ['Mod+Shift+G'], run: () => set({ dialog: { kind: 'palette', mode: 'symbols' } }), on: (s) => hasFile(s) && s.symbols.length > 0 },
  { id: 'search.bracket', keys: pc('Ctrl+Shift+B'), run: () => ed.act('editor.action.jumpToBracket'), on: hasFile },
  { id: 'search.back', keys: pc('Alt+Left'), mac: ['Ctrl+-'], run: () => a.visit(-1), on: (s) => s.trail[0] > 0 },
  { id: 'search.forward', keys: pc('Alt+Right'), mac: ['Ctrl+Shift+-'], run: () => a.visit(1), on: (s) => s.trail[0] < s.trail[1] - 1 },
  { id: 'search.definition', keys: ['F12', 'Mod+Shift+.'], run: () => ed.act('editor.action.revealDefinition'), on: (s) => hasFile(s) && s.lsp === 'on' },
  { id: 'search.references', keys: ['Shift+F12'], run: () => ed.act('editor.action.goToReferences'), on: (s) => hasFile(s) && s.lsp === 'on' },

  { id: 'view.palette', keys: ['Mod+Shift+P', 'F1'], run: () => set({ dialog: { kind: 'palette' } }) },
  { id: 'view.sidebar', keys: ['Shift+F2'], run: () => set((s) => ({ sideOpen: !s.sideOpen })), checked: (s) => s.sideOpen },
  { id: 'view.bottom', keys: ['F2'], run: () => set((s) => ({ bottomOpen: !s.bottomOpen })), checked: (s) => s.bottomOpen },
  { id: 'view.nextTab', keys: ['Ctrl+Tab'], run: () => turnTab(1), on: (s) => s.docs.length > 1 },
  { id: 'view.prevTab', keys: ['Ctrl+Shift+Tab'], run: () => turnTab(-1), on: (s) => s.docs.length > 1 },
  { id: 'view.full', keys: pc('Shift+F11'), mac: ['Mod+Ctrl+F'], run: () => api.fullScreen() },
  { id: 'view.theme', run: () => a.changeSettings({ theme: ed.isDark() ? 'light' : 'dark' }) },
  { id: 'view.zoomIn', keys: ['Mod+=', 'Mod++'], run: () => ed.zoom(1) },
  { id: 'view.zoomOut', keys: ['Mod+-'], run: () => ed.zoom(-1) },
  { id: 'view.zoomReset', keys: ['Mod+0'], run: () => ed.zoom(0) },
  { id: 'view.exam', run: () => a.changeSettings({ examMode: !get().settings.examMode }), checked: (s) => s.settings.examMode, on: noExam },

  { id: 'exam.open', run: () => set({ side: 'exam', sideOpen: true }) },
  { id: 'exam.start', run: () => set({ dialog: { kind: 'exam' } }), on: (s) => noExam(s) && s.debug === 'off' && !s.checking },
  { id: 'exam.finish', run: () => a.finishExam(), on: (s) => !noExam(s) && !s.checking },

  { id: 'project.addNew', run: () => set({ dialog: { kind: 'new', tab: 'file' } }), on: (s) => !!currentProject(s) },
  { id: 'project.addExisting', run: () => { const p = currentProject(); if (p) void a.addExisting(p.file) }, on: (s) => !!currentProject(s) },
  { id: 'project.options', run: () => { const p = currentProject(); if (p) set({ dialog: { kind: 'options', file: p.file } }) }, on: (s) => !!currentProject(s) },
  { id: 'project.workspace', run: () => a.saveWorkspace(), on: (s) => s.projects.length > 0 },
  { id: 'project.close', run: () => { const p = currentProject(); if (p) void a.closeProject(p.file) }, on: (s) => !!currentProject(s) },

  { id: 'run.buildRun', keys: ['F9'], mac: ['Mod+Return'], run: () => a.buildAndRun(), on: canRun },
  { id: 'run.build', keys: ['Ctrl+F9'], mac: ['Mod+Shift+B'], run: () => a.buildNow(), on: canRun },
  { id: 'run.run', keys: ['Ctrl+F10'], run: () => a.runOnly(), on: canRun },
  { id: 'run.compile', keys: ['Ctrl+Shift+F9'], run: () => a.buildNow('compile'), on: canRun },
  { id: 'run.rebuild', keys: ['Ctrl+F11'], run: () => a.buildNow('rebuild'), on: canRun },
  { id: 'run.clean', run: () => a.buildNow('clean'), on: canRun },
  { id: 'run.stop', keys: ['Shift+F9'], mac: ['Mod+.'], run: () => a.stop(), on: (s) => s.running || s.building || s.debug !== 'off' },
  { id: 'run.tests', keys: ['F6'], run: () => a.runTests(), on: canRun },
  { id: 'run.args', run: () => { const p = currentProject(); set({ dialog: p && a.subjectOf()?.kind === 'project' ? { kind: 'options', file: p.file } : { kind: 'settings', tab: 'run' } }) } },
  { id: 'run.settings', run: () => set({ dialog: { kind: 'settings', tab: 'compiler' } }) },
  { id: 'run.nextError', keys: ['Alt+F2'], run: () => a.jumpProblem(1), on: (s) => a.problems(s).length > 0 },
  { id: 'run.prevError', keys: ['Alt+F1'], run: () => a.jumpProblem(-1), on: (s) => a.problems(s).length > 0 },

  { id: 'debug.start', keys: ['F8'], run: () => a.debugStartOrContinue(), on: (s) => paused(s) || canRun(s) },
  { id: 'debug.pause', run: () => a.debugDo('pause'), on: (s) => s.debug === 'running' },
  { id: 'debug.stop', keys: ['Shift+F8'], run: () => { if (get().debug !== 'off') a.stop() }, on: (s) => s.debug !== 'off' },
  { id: 'debug.next', keys: ['F7'], run: () => a.debugDo('next'), on: (s) => paused(s) || canRun(s) },
  { id: 'debug.stepIn', keys: ['Shift+F7'], run: () => a.debugDo('stepIn'), on: (s) => paused(s) || canRun(s) },
  { id: 'debug.stepOut', keys: ['Ctrl+F7'], run: () => a.debugDo('stepOut'), on: paused },
  { id: 'debug.runTo', keys: ['F4'], run: () => a.runToCursor(), on: (s) => hasFile(s) && (paused(s) || canRun(s)) },
  { id: 'debug.breakpoint', keys: ['F5'], run: () => { const s = get(); if (s.active) ed.toggleBreakpoint(s.active, s.cursor.line) }, on: hasFile },
  { id: 'debug.watch', run: () => a.watchSelection(), on: hasFile },
  { id: 'debug.clear', run: () => { for (const f of Object.keys(get().breakpoints)) ed.setBreakpoints(f, []) }, on: (s) => Object.keys(s.breakpoints).length > 0 },

  { id: 'help.learn', run: () => set({ side: 'learn', sideOpen: true, lesson: null }), on: noExam },
  { id: 'help.tour', run: () => a.startTour(), on: (s) => s.debug === 'off' },
  { id: 'help.shortcuts', run: () => set({ dialog: { kind: 'shortcuts' } }) },
  { id: 'help.reference', run: () => api.openLink('https://en.cppreference.com/w/'), on: (s) => !s.settings.examMode },
  { id: 'help.about', run: () => set({ dialog: { kind: 'about' } }) }
]
const byId = new Map(COMMANDS.map((c) => [c.id as string, c]))
export const command = (id: Key) => byId.get(id)!
export function run(id: string) {
  // Entries of submenus carry what they act on.
  if (id.startsWith('open:')) return void a.openPath(id.slice(5))
  if (id.startsWith('target:')) { const p = currentProject(); return void (p && a.setTarget(p.file, id.slice(7))) }
  const c = byId.get(id)
  if (c && (!c.on || c.on(get()))) void c.run()
}

type Row = Key | '-' | { role: string; label: Key } | { label: Key; items: (s: App) => MenuItem[] }
const role = (r: string, label: Key): Row => ({ role: r, label })
const recent = (s: App): MenuItem[] => {
  const row = (p: string): MenuItem => ({ id: `open:${p}`, label: `${basename(p)}  (${basename(dirname(p))})` })
  const isProject = (p: string) => /\.(cbp|workspace)$/i.test(p)
  const [projects, files] = [s.recent.filter(isProject).slice(0, 8), s.recent.filter((p) => !isProject(p)).slice(0, 8)]
  return [...projects.map(row), ...(projects.length && files.length ? [{ separator: true }] : []), ...files.map(row)]
}
const targets = (s: App): MenuItem[] => {
  const p = currentProject(s)
  return p ? p.targets.map((x) => ({ id: `target:${x.name}`, label: x.name, checked: x.name === targetOf(p, s.target), enabled: !s.building && s.debug === 'off' })) : []
}
const MENUS: [Key, Row[]][] = [
  ['file', ['file.start', '-', 'file.quick', 'file.new', 'file.open', 'file.openFolder', { label: 'recent', items: recent }, '-', 'file.save', 'file.saveAs', 'file.saveAll', '-', 'file.close', 'file.closeAll', 'file.reopen', '-', 'file.print', 'file.reveal', '-', 'file.settings', ...(isMac ? [] : ['-', 'file.quit'] as Row[])]],
  ['edit', ['edit.undo', 'edit.redo', '-', role('cut', 'cut'), role('copy', 'copy'), role('paste', 'paste'), role('selectAll', 'selectAll'), '-', 'edit.complete', 'edit.comment', 'edit.blockComment', 'edit.format', 'edit.rename', 'edit.upper', 'edit.lower', 'edit.trim', '-', 'edit.duplicate', 'edit.deleteLine', 'edit.moveUp', 'edit.moveDown', 'edit.nextOccurrence', '-', 'edit.bookmark', 'edit.nextBookmark', 'edit.prevBookmark', 'edit.clearBookmarks', '-', 'edit.foldAll', 'edit.unfoldAll', 'edit.swap']],
  ['search', ['search.find', 'search.next', 'search.prev', 'search.replace', 'search.files', '-', 'search.line', 'search.goFile', 'search.goFunction', 'search.bracket', '-', 'search.definition', 'search.references', '-', 'search.back', 'search.forward']],
  ['view', ['view.palette', '-', 'view.sidebar', 'view.bottom', 'view.full', '-', 'view.nextTab', 'view.prevTab', '-', 'view.theme', 'view.zoomIn', 'view.zoomOut', 'view.zoomReset']],
  ['project', ['project.addNew', 'project.addExisting', '-', 'project.options', 'project.workspace', 'project.close']],
  ['buildMenu', ['run.buildRun', 'run.build', 'run.run', '-', 'run.compile', 'run.rebuild', 'run.clean', { label: 'target', items: targets }, '-', 'run.tests', 'run.stop', '-', 'run.nextError', 'run.prevError', '-', 'run.args', 'run.settings']],
  ['debugMenu', ['debug.start', 'debug.pause', 'debug.stop', '-', 'debug.next', 'debug.stepIn', 'debug.stepOut', 'debug.runTo', '-', 'debug.breakpoint', 'debug.clear', 'debug.watch']],
  ['exam', ['exam.open', 'exam.start', 'exam.finish', '-', 'view.exam']],
  ['help', ['help.tour', 'help.learn', '-', 'help.shortcuts', 'help.reference', 'help.about']]
]
export function buildMenus(s: App): MenuDef[] {
  return MENUS.map(([label, rows]) => ({
    label: t(label),
    items: rows.map((r): MenuItem => {
      if (r === '-') return { separator: true }
      if (typeof r === 'object' && 'items' in r) return { label: t(r.label), items: r.items(s) }
      if (typeof r === 'object') return { role: r.role, label: t(r.label), key: roleKeys[r.role] }
      const c = command(r)
      return { id: r, label: t(r), key: shownKey(c), enabled: !c.on || c.on(s), checked: c.checked?.(s) }
    })
  }))
}
const roleKeys: Record<string, string> = { cut: 'Mod+X', copy: 'Mod+C', paste: 'Mod+V', selectAll: 'Mod+A' }
const shownKey = (c: Command) => (isMac ? (c.mac?.[0] ?? c.keys?.[0]) : c.keys?.[0])

/** Turns "Mod+Shift+F9" into what is printed on the keyboard. */
export function pretty(key?: string): string {
  if (!key) return ''
  const parts = key.split('+').map((k) => (k === '' ? '+' : k))
  if (!isMac) return parts.map((k) => ({ Mod: 'Ctrl', Up: '↑', Down: '↓', Return: 'Enter', PageDown: 'PgDn', PageUp: 'PgUp', Left: '←', Right: '→', Space: t('space') })[k] ?? k).join('+')
  return parts.map((k) => ({ Mod: '⌘', Ctrl: '⌃', Shift: '⇧', Alt: '⌥', Up: '↑', Down: '↓', Return: '↩', PageDown: '⇟', PageUp: '⇞', Tab: '⇥', Left: '←', Right: '→', Space: t('space') })[k] ?? k).join('')
}
export const keyLabel = (id: Key) => pretty(shownKey(command(id)))
const accelerator = (k?: string) => k?.replace('Mod', 'CommandOrControl').replace(/\+\+$/, '+Plus')

function matches(e: KeyboardEvent, key: string): boolean {
  const parts = key.split('+')
  const k = parts.pop() || '+'
  const mod = parts.includes('Mod')
  if (k === '-' && parts.includes('Ctrl')) return e.code === 'Minus' && e.ctrlKey && !e.metaKey && !e.altKey && e.shiftKey === parts.includes('Shift')
  const ctrl = parts.includes('Ctrl') || (mod && !isMac)
  const meta = mod && isMac
  if (e.ctrlKey !== ctrl || e.metaKey !== meta || e.altKey !== parts.includes('Alt')) return false
  if (k !== '+' && k !== '=' && e.shiftKey !== parts.includes('Shift')) return false
  const special: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', Return: 'Enter', Space: ' ' }
  // Letters by physical key: with Alt or a Polish layout the produced character differs.
  if (/^[A-Z]$/.test(k)) return e.code === `Key${k}` || (!e.altKey && e.key.toUpperCase() === k)
  if (k === '.') return e.code === 'Period'
  if (k === '/') return e.code === 'Slash'
  return e.key === (special[k] ?? k)
}

export function installKeys() {
  window.addEventListener('keydown', (e) => {
    const s = get()
    // AltGr types Polish letters on Windows and arrives as Ctrl+Alt.
    if (e.getModifierState('AltGraph') || e.isComposing) return
    if (s.dialog || s.ask || s.tour !== null) return
    const inTerm = !!(e.target as HTMLElement).closest?.('.term')
    const inField = !inTerm && !(e.target as HTMLElement).closest?.('.monaco-editor') && /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName)
    for (const c of COMMANDS) {
      const hit = [...(c.keys ?? []), ...(isMac ? (c.mac ?? []) : [])].find((k) => matches(e, k))
      if (!hit) continue
      const fkey = /F\d+$/.test(hit)
      // Plain Ctrl+letter belongs to the running program while the console has the focus.
      if (inTerm && !fkey && !isMac) return
      // Arrows with Alt move by words in a text field.
      if (inField && /Left|Right|Space/.test(hit)) return
      if (inField && !fkey && c.id.startsWith('edit.')) return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat || /^(debug\.(next|stepIn)|edit\.|view\.zoom|search\.)/.test(c.id)) run(c.id)
      return
    }
  }, true)
}

export function installMenu(onCommand: (f: (id: string) => void) => void) {
  onCommand(run)
  if (!isMac) return
  let last = ''
  let timer = 0
  const push = (s: App) => {
    const m = buildMenus(s).map((x) => ({ ...x, items: x.items.map((i) => ({ ...i, ...(i.key ? { key: accelerator(i.key) } : {}) })) }))
    const j = JSON.stringify(m)
    if (j === last) return
    last = j
    void api.setMenu(m)
  }
  useApp.subscribe(() => {
    clearTimeout(timer)
    timer = window.setTimeout(() => push(get()), 60)
  })
  push(get())
}
