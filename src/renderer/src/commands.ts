import type { MenuDef, MenuItem } from '../../shared/types'
import * as a from './actions'
import { api, isMac } from './api'
import * as ed from './editor'
import { t, type Key } from './i18n'
import { get, projectOf, set, useApp, type App } from './store'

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

export const COMMANDS: Command[] = [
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
  { id: 'edit.foldAll', run: () => ed.act('editor.foldAll'), on: hasFile },
  { id: 'edit.unfoldAll', run: () => ed.act('editor.unfoldAll'), on: hasFile },

  { id: 'search.find', keys: ['Mod+F'], run: () => ed.act('actions.find'), on: hasFile },
  { id: 'search.replace', keys: ['Mod+R', 'Mod+H'], run: () => ed.act('editor.action.startFindReplaceAction'), on: hasFile },
  { id: 'search.files', keys: ['Mod+Shift+F'], run: () => { set({ side: 'search', sideOpen: true }); requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#search-input')?.select()) } },
  { id: 'search.line', keys: ['Mod+G'], run: () => ed.act('editor.action.gotoLine'), on: hasFile },
  { id: 'search.definition', keys: ['F12', 'Mod+Shift+.'], run: () => ed.act('editor.action.revealDefinition'), on: (s) => hasFile(s) && s.lsp === 'on' },
  { id: 'search.references', keys: ['Shift+F12'], run: () => ed.act('editor.action.goToReferences'), on: (s) => hasFile(s) && s.lsp === 'on' },

  { id: 'view.palette', keys: ['Mod+Shift+P', 'F1'], run: () => set({ dialog: { kind: 'palette' } }) },
  { id: 'view.sidebar', keys: ['Shift+F2'], run: () => set((s) => ({ sideOpen: !s.sideOpen })), checked: (s) => s.sideOpen },
  { id: 'view.bottom', keys: ['F2'], run: () => set((s) => ({ bottomOpen: !s.bottomOpen })), checked: (s) => s.bottomOpen },
  { id: 'view.theme', run: () => a.changeSettings({ theme: ed.isDark() ? 'light' : 'dark' }) },
  { id: 'view.zoomIn', keys: ['Mod+=', 'Mod++'], run: () => ed.zoom(1) },
  { id: 'view.zoomOut', keys: ['Mod+-'], run: () => ed.zoom(-1) },
  { id: 'view.zoomReset', keys: ['Mod+0'], run: () => ed.zoom(0) },
  { id: 'view.exam', run: () => a.changeSettings({ examMode: !get().settings.examMode }), checked: (s) => s.settings.examMode },

  { id: 'project.addNew', run: () => set({ dialog: { kind: 'new', tab: 'file' } }), on: (s) => !!currentProject(s) },
  { id: 'project.addExisting', run: () => { const p = currentProject(); if (p) void a.addExisting(p.file) }, on: (s) => !!currentProject(s) },
  { id: 'project.options', run: () => { const p = currentProject(); if (p) set({ dialog: { kind: 'options', file: p.file } }) }, on: (s) => !!currentProject(s) },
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
  { id: 'run.nextError', keys: ['Alt+F2'], run: () => a.jumpProblem(1) },
  { id: 'run.prevError', keys: ['Alt+F1'], run: () => a.jumpProblem(-1) },

  { id: 'debug.start', keys: ['F8'], run: () => a.debugStartOrContinue(), on: (s) => paused(s) || canRun(s) },
  { id: 'debug.pause', run: () => a.debugDo('pause'), on: (s) => s.debug === 'running' },
  { id: 'debug.stop', keys: ['Shift+F8'], run: () => { if (get().debug !== 'off') a.stop() }, on: (s) => s.debug !== 'off' },
  { id: 'debug.next', keys: ['F7'], run: () => a.debugDo('next'), on: (s) => paused(s) || canRun(s) },
  { id: 'debug.stepIn', keys: ['Shift+F7'], run: () => a.debugDo('stepIn'), on: (s) => paused(s) || canRun(s) },
  { id: 'debug.stepOut', keys: ['Ctrl+F7'], run: () => a.debugDo('stepOut'), on: paused },
  { id: 'debug.runTo', keys: ['F4'], run: () => a.runToCursor(), on: (s) => hasFile(s) && (paused(s) || canRun(s)) },
  { id: 'debug.breakpoint', keys: ['F5'], run: () => { const s = get(); if (s.active) ed.toggleBreakpoint(s.active, s.cursor.line) }, on: hasFile },
  { id: 'debug.clear', run: () => { for (const f of Object.keys(get().breakpoints)) ed.setBreakpoints(f, []) }, on: (s) => Object.keys(s.breakpoints).length > 0 },

  { id: 'help.learn', run: () => set({ side: 'learn', sideOpen: true, lesson: null }) },
  { id: 'help.tour', run: () => a.startTour(), on: (s) => s.debug === 'off' },
  { id: 'help.shortcuts', run: () => set({ dialog: { kind: 'shortcuts' } }) },
  { id: 'help.reference', run: () => api.openLink('https://en.cppreference.com/w/'), on: (s) => !s.settings.examMode },
  { id: 'help.about', run: () => set({ dialog: { kind: 'about' } }) }
]
const byId = new Map(COMMANDS.map((c) => [c.id as string, c]))
export const command = (id: Key) => byId.get(id)!
export function run(id: string) {
  const c = byId.get(id)
  if (c && (!c.on || c.on(get()))) void c.run()
}

type Row = Key | '-' | { role: string; label: Key }
const role = (r: string, label: Key): Row => ({ role: r, label })
const MENUS: [Key, Row[]][] = [
  ['file', ['file.quick', 'file.new', 'file.open', 'file.openFolder', '-', 'file.save', 'file.saveAs', 'file.saveAll', '-', 'file.close', 'file.closeAll', 'file.reopen', '-', 'file.settings']],
  ['edit', ['edit.undo', 'edit.redo', '-', role('cut', 'cut'), role('copy', 'copy'), role('paste', 'paste'), role('selectAll', 'selectAll'), '-', 'edit.comment', 'edit.blockComment', 'edit.format', 'edit.rename', 'edit.upper', 'edit.lower', '-', 'edit.duplicate', 'edit.deleteLine', 'edit.moveUp', 'edit.moveDown', 'edit.nextOccurrence', '-', 'edit.bookmark', 'edit.nextBookmark', 'edit.prevBookmark', '-', 'edit.foldAll', 'edit.unfoldAll', 'edit.swap']],
  ['search', ['search.find', 'search.replace', 'search.files', '-', 'search.line', 'search.definition', 'search.references']],
  ['view', ['view.palette', '-', 'view.sidebar', 'view.bottom', '-', 'view.theme', 'view.zoomIn', 'view.zoomOut', 'view.zoomReset', '-', 'view.exam']],
  ['project', ['project.addNew', 'project.addExisting', '-', 'project.options', 'project.close']],
  ['buildMenu', ['run.buildRun', 'run.build', 'run.run', '-', 'run.compile', 'run.rebuild', 'run.clean', '-', 'run.tests', 'run.stop', '-', 'run.nextError', 'run.prevError', '-', 'run.args', 'run.settings']],
  ['debugMenu', ['debug.start', 'debug.pause', 'debug.stop', '-', 'debug.next', 'debug.stepIn', 'debug.stepOut', 'debug.runTo', '-', 'debug.breakpoint', 'debug.clear']],
  ['help', ['help.tour', 'help.learn', '-', 'help.shortcuts', 'help.reference', 'help.about']]
]
export function buildMenus(s: App): MenuDef[] {
  return MENUS.map(([label, rows]) => ({
    label: t(label),
    items: rows.map((r): MenuItem => {
      if (r === '-') return { separator: true }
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
  if (!isMac) return parts.map((k) => ({ Mod: 'Ctrl', Up: '↑', Down: '↓', Return: 'Enter', PageDown: 'PgDn', PageUp: 'PgUp' })[k] ?? k).join('+')
  return parts.map((k) => ({ Mod: '⌘', Ctrl: '⌃', Shift: '⇧', Alt: '⌥', Up: '↑', Down: '↓', Return: '↩', PageDown: '⇟', PageUp: '⇞' })[k] ?? k).join('')
}
export const keyLabel = (id: Key) => pretty(shownKey(command(id)))
const accelerator = (k?: string) => k?.replace('Mod', 'CommandOrControl').replace(/\+\+$/, '+Plus')

function matches(e: KeyboardEvent, key: string): boolean {
  const parts = key.split('+')
  const k = parts.pop() || '+'
  const mod = parts.includes('Mod')
  const ctrl = parts.includes('Ctrl') || (mod && !isMac)
  const meta = mod && isMac
  if (e.ctrlKey !== ctrl || e.metaKey !== meta || e.altKey !== parts.includes('Alt')) return false
  if (k !== '+' && k !== '=' && e.shiftKey !== parts.includes('Shift')) return false
  const special: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown', Return: 'Enter' }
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
    const m = buildMenus(s).map((x) => ({ ...x, items: x.items.map((i) => ({ ...i, key: accelerator(i.key) })) }))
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
