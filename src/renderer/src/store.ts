import { create } from 'zustand'
import type { IconName } from './ui/Icon'
import {
  DEFAULT_SETTINGS,
  type Breakpoint, type BuildResult, type Diagnostic, type Encoding, type Frame, type LogLine, type Project, type Session, type Settings,
  type TestCase, type TestResult, type Toolchain
} from '../../shared/types'

export interface Doc {
  path: string
  encoding: Encoding
  eol: string
  mtime: number
  dirty: boolean
  readOnly: boolean
  /** Has no name chosen by the user yet. */
  draft?: boolean
}
/** Where a file goes: a path, and the project it joins. */
export interface SaveTarget {
  path: string
  project: string | null
}
export interface Ask {
  title: string
  note?: string
  input?: { value: string; hint?: string; check?: (v: string) => string | null }
  buttons: { id: string; label: string; kind?: 'primary' | 'danger' }[]
  done: (id: string, value: string) => void
}
export interface Sym {
  name: string
  detail: string
  kind: number
  line: number
  children: Sym[]
}
export type BottomTab = 'console' | 'problems' | 'log' | 'tests'
export type SideTab = 'files' | 'symbols' | 'search' | 'learn' | 'exam'
export type Dialog =
  | { kind: 'new'; tab?: 'program' | 'project' | 'file' | 'class'; template?: string }
  | { kind: 'settings'; tab?: 'look' | 'editor' | 'compiler' | 'run' } | { kind: 'options'; file: string } | { kind: 'palette'; mode?: 'files' | 'symbols' } | { kind: 'start' } | { kind: 'save'; from: string; why?: 'run' | 'copy'; done: (r: SaveTarget | null) => void } | { kind: 'exam' } | { kind: 'examResult'; result: ExamResult } | { kind: 'about' } | { kind: 'shortcuts' }

/** Points for the parts of one exam task; a note says why there may be none. */
export interface TaskScore {
  id: string
  points: number[]
  got: string[]
  problem: 'build' | 'crash' | 'timeout' | 'nofile' | null
}
export interface ExamResult {
  tasks: TaskScore[]
  minutes: number
  timeUp: boolean
}

export interface App {
  ready: boolean
  settings: Settings
  tools: Toolchain | null
  docs: Doc[]
  active: string | null
  projects: Project[]
  activeProject: string | null
  target: Record<string, string>
  folder: string | null
  folderTick: number
  recent: string[]
  closed: string[]

  side: SideTab
  sideOpen: boolean
  bottom: BottomTab
  bottomOpen: boolean
  dialog: Dialog | null
  ask: Ask | null
  toast: { id: number; text: string; kind: 'info' | 'error'; action?: { label: string; run: () => void } } | null
  context: { x: number; y: number; items: ContextItem[] } | null

  building: boolean
  running: boolean
  log: LogLine[]
  buildDiags: Diagnostic[]
  liveDiags: Record<string, Diagnostic[]>
  lastBuild: BuildResult | null
  cursor: { line: number; col: number }
  symbols: Sym[]
  lsp: 'off' | 'starting' | 'on'

  debug: 'off' | 'starting' | 'running' | 'paused'
  frames: Frame[]
  frame: number
  stops: number
  crash: string | null
  watches: string[]
  breakpoints: Record<string, Breakpoint[]>
  bookmarks: Record<string, number[]>

  testsOwner: string | null
  tests: TestCase[]
  results: (TestResult | null)[]
  testing: boolean
  /** Lesson shown in the side panel; null shows the list. */
  lesson: string | null
  /** Step of the introduction, or null when it is not shown. */
  tour: number | null
  /** What was open last time, until something is opened now. */
  previous: Session | null
  /** Number of a newer version waiting on the web page. */
  update: string | null
  /** Percent of the new version already downloaded. */
  updating: number | null
  /** Name of the file that has just been saved, shown for a moment. */
  saved: string | null
  /** Position in the list of visited places, and its length. */
  trail: [number, number]
  /** Task shown in the exam panel; null shows the list. */
  examTask: string | null
  examScore: TaskScore | null
  checking: boolean
}
export interface ContextItem {
  label?: string
  run?: () => void
  /** Shortcut shown on the right. */
  key?: string
  disabled?: boolean
  danger?: boolean
  checked?: boolean
  icon?: IconName
  separator?: boolean
}

export const useApp = create<App>(() => ({
  ready: false, settings: DEFAULT_SETTINGS, tools: null, docs: [], active: null, projects: [], activeProject: null, target: {}, folder: null, folderTick: 0,
  recent: [], closed: [], side: 'files', sideOpen: true, bottom: 'console', bottomOpen: true, dialog: null, ask: null, toast: null, context: null,
  building: false, running: false, log: [], buildDiags: [], liveDiags: {}, lastBuild: null, cursor: { line: 1, col: 1 }, symbols: [], lsp: 'off',
  debug: 'off', frames: [], frame: 0, stops: 0, crash: null, watches: [], breakpoints: {}, bookmarks: {},
  testsOwner: null, tests: [], results: [], testing: false, lesson: null, tour: null, previous: null, update: null, updating: null, saved: null, trail: [-1, 0], examTask: null, examScore: null, checking: false
}))
export const get = useApp.getState
export const set = useApp.setState

let toastId = 0
export function toast(text: string, kind: 'info' | 'error' = 'info', action?: { label: string; run: () => void }) {
  const id = ++toastId
  set({ toast: { id, text, kind, action } })
  setTimeout(() => get().toast?.id === id && set({ toast: null }), action ? 12000 : kind === 'error' ? 7000 : 4000)
}

export function ask(a: Omit<Ask, 'done'>): Promise<{ id: string; value: string }> {
  // A second question must not silently drop the first one.
  get().ask?.done('cancel', '')
  return new Promise((resolve) => set({ ask: { ...a, done: (id, value) => { set({ ask: null }); resolve({ id, value }) } } }))
}

export const docOf = (p: string | null) => get().docs.find((d) => d.path === p) ?? null
export const projectOf = (p: string | null, projects = get().projects) =>
  p ? (projects.find((x) => x.file === get().activeProject && x.units.some((u) => u.path === p)) ?? projects.find((x) => x.units.some((u) => u.path === p)) ?? null) : null
export const targetOf = (p: Project, target = get().target) => {
  const name = target[p.file]
  return p.targets.some((x) => x.name === name) ? name : p.defaultTarget
}

export function sessionOf(s: App): Session {
  // Looking at the start window and closing the program must not forget yesterday's files.
  const open = s.previous && !s.docs.length && !s.projects.length ? s.previous
    : { files: s.docs.map((d) => d.path), active: s.active, projects: s.projects.map((p) => p.file), activeProject: s.activeProject }
  return {
    folder: s.folder, files: open.files, active: open.active, projects: open.projects, activeProject: open.activeProject,
    target: s.target, recent: s.recent, breakpoints: s.breakpoints, bookmarks: s.bookmarks, watches: s.watches
  }
}
