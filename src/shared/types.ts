export type Lang = 'pl' | 'en'
export type Theme = 'dark' | 'light' | 'system'

export interface Settings {
  lang: Lang
  theme: Theme
  fontSize: number
  tabSize: number
  wordWrap: boolean
  minimap: boolean
  autoSave: boolean
  formatOnSave: boolean
  braceStyle: 'newline' | 'sameline'
  suggestions: boolean
  liveErrors: boolean
  examMode: boolean
  /** What the program shows when it starts: the start window, or the files from last time. */
  startScreen: 'ask' | 'last'
  /** A mock exam in progress. It goes on when the program is closed, like a real clock. */
  exam: ExamRun | null
  /** Best result in each exam task: points for its parts. */
  examBest: Record<string, number[]>
  cppStandard: string
  cStandard: string
  warnings: 'off' | 'normal' | 'strict'
  sanitize: boolean
  /** -O2 for single files. */
  optimize: boolean
  /** Free text, as in the compiler settings of Code::Blocks. */
  defines: string
  extraFlags: string
  linkLibs: string
  /** Given to programs that are single files. */
  programArgs: string
  codeFont: 'jetbrains' | 'system' | 'courier'
  codeColors: 'ceplus' | 'classic'
  lineNumbers: boolean
  showSpaces: boolean
  /** The introduction was finished or skipped. */
  tourDone: boolean
  compilerPath: string
  workFolder: string
  /** Finished lessons of the course. */
  lessonsDone: string[]
}

export interface ExamRun {
  tasks: string[]
  /** Date.now() at the start. */
  start: number
  minutes: number
  /** Whether hints were already off before the exam. */
  hintsOff: boolean
}

export interface Unit {
  /** Path exactly as written in the project file, with forward slashes. */
  name: string
  path: string
  targets: string[]
  compile: boolean
  link: boolean
}

export interface FlagSet {
  compiler: string[]
  includeDirs: string[]
  linker: string[]
  libs: string[]
  libDirs: string[]
}

export interface Target extends FlagSet {
  name: string
  output: string
  objDir: string
  /** 0 GUI, 1 console, 2 static library, 3 dynamic library, 4 commands only */
  type: number
  workingDir: string
  args: string
  before: string[]
  after: string[]
}

export interface Project extends FlagSet {
  file: string
  dir: string
  title: string
  defaultTarget: string
  targets: Target[]
  units: Unit[]
  before: string[]
  after: string[]
}

export type Severity = 'error' | 'warning' | 'note'
export interface Diagnostic {
  file: string
  line: number
  col: number
  severity: Severity
  message: string
}

export type BuildMode = 'build' | 'rebuild' | 'clean' | 'compile'
export interface BuildRequest {
  kind: 'file' | 'project'
  path: string
  target?: string
  mode: BuildMode
  /** Only for mode "compile": the single source to compile. */
  source?: string
}
export interface BuildResult {
  ok: boolean
  cancelled: boolean
  diagnostics: Diagnostic[]
  ms: number
  exe: string | null
  cwd: string
  args: string[]
  runnable: boolean
}
export interface LogLine {
  kind: 'cmd' | 'out' | 'info' | 'ok' | 'fail'
  text: string
}

export interface Toolchain {
  ok: boolean
  cc: string
  cxx: string
  ar: string
  kind: 'gcc' | 'clang'
  version: string
  binDir: string
  source: 'bundled' | 'system' | 'custom'
  debugger: { kind: 'gdb' | 'lldb-dap'; path: string } | null
  /** Command the user can run to install a compiler, when none was found. */
  installHint: string
  platform: string
}

export interface TestCase {
  name: string
  input: string
  expected: string
}
export interface TestResult {
  status: 'pass' | 'fail' | 'timeout' | 'crash'
  output: string
  ms: number
  code: number | null
}

export interface OpenedFile {
  path: string
  text: string
  encoding: Encoding
  eol: '\n' | '\r\n'
  mtime: number
}
export type Encoding = 'utf-8' | 'utf-8-bom' | 'windows-1250'

export interface Breakpoint {
  line: number
  condition?: string
}
export interface Frame {
  id: number
  name: string
  file: string | null
  line: number
}
export interface Variable {
  name: string
  value: string
  type: string
  /** 0 when the variable has no children */
  ref: number
}
export interface DebugStart {
  exe: string
  args: string[]
  cwd: string
  breakpoints: Record<string, Breakpoint[]>
  cols: number
  rows: number
}
export type DebugAction = 'continue' | 'next' | 'stepIn' | 'stepOut' | 'pause'
export type DebugEvent =
  | { type: 'stopped'; reason: string; signal?: string; frames: Frame[] }
  | { type: 'running' }
  | { type: 'ended'; code: number | null }
  | { type: 'message'; text: string }

export interface SearchHit {
  file: string
  line: number
  col: number
  length: number
  text: string
}
export interface SearchQuery {
  text: string
  matchCase: boolean
  wholeWord: boolean
  regex: boolean
}

export interface DirEntry {
  name: string
  path: string
  dir: boolean
}

export interface Session {
  /** The folder the user works in. */
  folder: string | null
  files: string[]
  active: string | null
  projects: string[]
  activeProject: string | null
  target: Record<string, string>
  recent: string[]
  breakpoints: Record<string, Breakpoint[]>
  bookmarks: Record<string, number[]>
  watches: string[]
}

export interface ProgramExit {
  id: number
  code: number
  signal: number
  ms: number
}

/** Everything the window can ask the main process to do. */
export interface Api {
  getSettings(): Settings
  setSettings(patch: Partial<Settings>): Settings
  getSession(): Session
  setSession(s: Session): void
  getToolchain(refresh?: boolean): Toolchain
  installCompiler(): void
  startupFiles(): string[]

  readFile(path: string): OpenedFile
  writeFile(path: string, text: string, encoding: Encoding, eol: string): number
  mtime(path: string): number | null
  createFile(path: string, text: string): void
  /** A new file without a name yet. It is kept in the program's own folder until it is saved, so nothing is lost in a crash. */
  newDraft(name: string, ext: string, text: string): string
  dropDraft(path: string): void
  /** Drafts left behind by a crash. */
  drafts(): string[]
  rename(from: string, to: string): void
  trash(path: string): void
  listDir(path: string): DirEntry[]
  reveal(path: string): void
  openDialog(kind: 'open' | 'folder' | 'compiler' | 'addFiles', dir?: string): string[]
  saveDialog(suggested: string): string | null
  saveWorkspace(file: string, title: string, projects: string[], active: string | null): void
  print(title: string, text: string): void
  fullScreen(): void
  openLink(url: string): void
  /** Number of the newest published version, or null when it is not known. */
  newestVersion(): string | null
  /** Downloads and checks a version; false when this copy of the program has to be updated by hand. */
  prepareUpdate(version: string): boolean
  clipboardText(): string

  createProject(opts: { dir: string; name: string; lang: 'c' | 'cpp'; files: { name: string; text: string }[] }): Project
  loadProject(file: string): Project
  loadWorkspace(file: string): string[]
  addUnits(file: string, paths: string[]): Project
  removeUnit(file: string, name: string): Project
  renameUnit(file: string, name: string, newName: string): Project
  updateProject(file: string, target: string, change: ProjectChange): Project

  build(req: BuildRequest): BuildResult
  cancelBuild(): void
  compileCommands(files: string[], projects: string[], targets: Record<string, string>): Record<string, { workingDirectory: string; compilationCommand: string[] }>

  runProgram(exe: string, args: string[], cwd: string, cols: number, rows: number): number
  runInput(data: string): void
  runResize(cols: number, rows: number): void
  runAck(chars: number): void
  runStop(): void
  runTest(exe: string, args: string[], cwd: string, input: string, expected: string): TestResult
  loadTests(owner: string): TestCase[]
  saveTests(owner: string, tests: TestCase[]): void

  search(q: SearchQuery, roots: string[], files: string[], open: Record<string, string>): SearchHit[]

  lspStart(root: string): boolean
  lspSend(message: unknown): void

  debugStart(opts: DebugStart): void
  debugAction(action: DebugAction): void
  debugRunTo(file: string, line: number): void
  debugStop(): void
  debugBreakpoints(file: string, list: Breakpoint[]): void
  debugVariables(frame: number): Variable[]
  debugChildren(ref: number): Variable[]
  debugEvaluate(expr: string, frame: number): Variable

  setMenu(menu: MenuDef[]): void
  setTitleBar(bg: string, fg: string): void
  /** With `updating` the prepared version takes the place of this one and starts. */
  closeNow(updating?: boolean): void
}

export interface ProjectChange {
  standard?: string
  cStandard?: string
  warnings?: 'off' | 'normal' | 'strict'
  optimize?: string
  libs?: string[]
  includeDirs?: string[]
  extra?: string[]
  args?: string
  workingDir?: string
}

export interface MenuItem {
  id?: string
  label?: string
  key?: string
  role?: string
  /** A submenu. */
  items?: MenuItem[]
  enabled?: boolean
  checked?: boolean
  separator?: boolean
}
export interface MenuDef {
  label: string
  items: MenuItem[]
}

export interface Events {
  buildLog: LogLine[]
  runData: string
  runExit: ProgramExit
  lsp: unknown
  lspExit: null
  debug: DebugEvent
  command: string
  openPath: string
  closeRequested: null
  updateProgress: number
}

export const DEFAULT_SETTINGS: Settings = {
  lang: 'en',
  theme: 'system',
  fontSize: 15,
  tabSize: 4,
  wordWrap: false,
  minimap: false,
  autoSave: true,
  formatOnSave: false,
  braceStyle: 'newline',
  suggestions: true,
  liveErrors: true,
  examMode: false,
  startScreen: 'ask',
  exam: null,
  examBest: {},
  optimize: false,
  defines: '',
  extraFlags: '',
  linkLibs: '',
  programArgs: '',
  codeFont: 'jetbrains',
  codeColors: 'ceplus',
  lineNumbers: true,
  showSpaces: false,
  tourDone: false,
  cppStandard: 'gnu++17',
  cStandard: 'gnu17',
  warnings: 'normal',
  sanitize: false,
  compilerPath: '',
  workFolder: '',
  lessonsDone: []
}

export const isCpp = (p: string) => /\.(cpp|cc|cxx|c\+\+|C)$/.test(p) || /\.CPP$/.test(p)
export const isC = (p: string) => /\.c$/.test(p)
export const isSource = (p: string) => isCpp(p) || isC(p)
export const isHeader = (p: string) => /\.(h|hpp|hh|hxx|inl)$/i.test(p)
export const isCode = (p: string) => isSource(p) || isHeader(p)
