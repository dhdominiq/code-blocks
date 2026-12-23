import { app, clipboard, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, net, shell, type MenuItemConstructorOptions } from 'electron'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { type Api, type Breakpoint, type Events, type MenuItem, type Project, type TestCase } from '../shared/types'
import { build, cancelBuild, compileCommand, type Context } from './build'
import * as cbp from './cbp'
import { DapDebugger } from './debug/dap'
import { GdbDebugger } from './debug/gdb'
import type { Debugger } from './debug/types'
import * as files from './files'
import { sendServer, startServer, stopServer } from './lsp'
import { shipped } from './paths'
import * as runner from './run'
import { getSession, getSettings, setSession, setSettings, takeOver } from './store'
import { findToolchain, toolEnv } from './toolchain'
import * as update from './update'

const mac = process.platform === 'darwin'
const win32 = process.platform === 'win32'

if (process.env.CEPLUS_USER_DATA) app.setPath('userData', process.env.CEPLUS_USER_DATA)
try {
  takeOver(app.getPath('userData'), process.env.CEPLUS_OLD_DATA ?? (process.env.CEPLUS_USER_DATA ? '' : path.join(app.getPath('appData'), 'Blocks')))
} catch { /* starting with fresh settings is fine */ }

let win: BrowserWindow | null = null
let closing = false
let debug: Debugger | null = null
let debugInput: ((s: string) => void) | null = null
let debugResize: ((c: number, r: number) => void) | null = null
let pendingPaths: string[] = []
let ready = false

function emit<K extends keyof Events>(event: K, data: Events[K]) {
  if (win && !win.isDestroyed()) win.webContents.send('event', event, data)
}

const OPENABLE = /\.(c|cc|cpp|cxx|h|hh|hpp|hxx|inl|txt|cbp|workspace|in|out|csv|md)$/i
const pathsFrom = (argv: string[], cwd: string) =>
  argv.slice(app.isPackaged ? 1 : 2).filter((a) => !a.startsWith('-') && OPENABLE.test(a)).map((a) => path.resolve(cwd, a)).filter((p) => existsSync(p))

const tools = () => findToolchain(getSettings().compilerPath)
async function context(): Promise<Context> {
  return { settings: getSettings(), tools: await tools(), log: (l) => emit('buildLog', l) }
}

async function loadProject(file: string): Promise<Project> {
  return cbp.readProject(await fs.readFile(file, 'utf8'), file)
}
async function editProject(file: string, change: (xml: string) => string): Promise<Project> {
  const before = await fs.readFile(file, 'utf8')
  const after = change(before)
  const p = cbp.readProject(after, file)
  if (after !== before) await files.writeFile(file, after, 'utf-8', /\r\n/.test(before) ? '\r\n' : '\n')
  return p
}
const relative = (file: string, p: string) => {
  const rel = path.relative(path.dirname(file), p)
  return rel.replace(/\\/g, '/')
}

const draftDir = () => path.join(app.getPath('userData'), 'drafts')
const isDraft = (p: string) => path.dirname(path.resolve(p)) === draftDir()

type Async<T> = { [K in keyof T]: T[K] extends (...a: infer A) => infer R ? (...a: A) => R | Promise<R> : never }

const api: Async<Api> = {
  getSettings,
  setSettings(patch) {
    const s = setSettings(patch)
    nativeTheme.themeSource = s.theme
    return s
  },
  getSession,
  setSession,
  getToolchain: (refresh) => findToolchain(getSettings().compilerPath, refresh),
  installCompiler() {
    if (mac) spawn('/usr/bin/xcode-select', ['--install'], { stdio: 'ignore' }).on('error', () => null)
  },
  startupFiles() {
    ready = true
    const p = pendingPaths
    pendingPaths = []
    return p
  },

  readFile: files.readFile,
  writeFile: files.writeFile,
  async mtime(p) {
    return (await fs.stat(p).catch(() => null))?.mtimeMs ?? null
  },
  async createFile(p, text) {
    await fs.mkdir(path.dirname(p), { recursive: true })
    // "wx" refuses to overwrite a file that already exists.
    await fs.writeFile(p, text, { flag: 'wx' })
  },
  async newDraft(name, ext, text) {
    await fs.mkdir(draftDir(), { recursive: true })
    const taken = new Set((await fs.readdir(draftDir())).map((n) => n.replace(/\.[^.]*$/, '')))
    let n = 1
    while (taken.has(`${name} ${n}`)) n++
    const file = path.join(draftDir(), `${name} ${n}.${ext}`)
    await fs.writeFile(file, text, { flag: 'wx' })
    return file
  },
  async dropDraft(p) {
    if (!isDraft(p)) return
    await fs.rm(p, { force: true })
    await fs.rm(runner.testsFile(p), { force: true })
  },
  async drafts() {
    return (await fs.readdir(draftDir()).catch(() => [] as string[])).filter((n) => OPENABLE.test(n)).sort().map((n) => path.join(draftDir(), n))
  },
  async rename(from, to) {
    // On Windows and macOS a change of letter case refers to the same file and must be allowed.
    if (from.toLowerCase() !== to.toLowerCase() && existsSync(to)) throw new Error('exists')
    await fs.rename(from, to)
  },
  trash: (p) => shell.trashItem(p),
  listDir: files.listDir,
  reveal: (p) => shell.showItemInFolder(p),
  async openDialog(kind, dir) {
    const pl = getSettings().lang === 'pl'
    const code = { name: 'C / C++', extensions: ['cpp', 'c', 'h', 'hpp', 'cc', 'cxx', 'cbp', 'workspace', 'txt'] }
    const any = { name: pl ? 'Wszystkie pliki' : 'All files', extensions: ['*'] }
    const r = await dialog.showOpenDialog(win!, {
      defaultPath: dir,
      properties: kind === 'folder' ? ['openDirectory', 'createDirectory'] : kind === 'compiler' ? ['openFile'] : ['openFile', 'multiSelections'],
      filters: kind === 'folder' || kind === 'compiler' ? [] : [code, any]
    })
    return r.canceled ? [] : r.filePaths
  },
  async saveDialog(suggested) {
    const r = await dialog.showSaveDialog(win!, {
      defaultPath: suggested,
      filters: [{ name: 'C++', extensions: ['cpp'] }, { name: 'C', extensions: ['c'] }, { name: 'Header', extensions: ['h', 'hpp'] }, { name: '*', extensions: ['*'] }]
    })
    return r.canceled || !r.filePath ? null : r.filePath
  },
  async saveWorkspace(file, title, projects, active) {
    await files.writeFile(file, cbp.newWorkspaceXml(title, file, projects, active), 'utf-8', '\n')
  },
  async print(title, text) {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const html = `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>@page{margin:14mm}h1{font:600 12pt sans-serif;margin:0 0 4mm}ol{margin:0;padding-left:12mm;font:9.5pt/1.45 Menlo,Consolas,'DejaVu Sans Mono',monospace}li{white-space:pre-wrap;overflow-wrap:anywhere}li::marker{color:#888}</style><h1>${esc(title)}</h1><ol>${text.split(/\r?\n/).map((l) => `<li>${esc(l)}</li>`).join('')}</ol>`
    const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } })
    try {
      await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
      // The tests look at the page itself instead of a printer.
      if (process.env.CEPLUS_PRINT_TO) return void (await fs.writeFile(process.env.CEPLUS_PRINT_TO, await w.webContents.printToPDF({})))
      await new Promise<void>((done, fail) => w.webContents.print({}, (ok, why) => (ok || /cancel/i.test(why) ? done() : fail(new Error(why)))))
    } finally {
      w.destroy()
    }
  },
  fullScreen: () => win?.setFullScreen(!win.isFullScreen()),
  clipboardText: async () => clipboard.readText(),
  openLink(url) {
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
  },
  async newestVersion() {
    const from = update.latest()
    if (!from) return null
    // GitHub sends this address on to the page of the newest version. Only that new address is read; nothing about the user is sent.
    return new Promise((done, fail) => {
      const ask = net.request({ url: from, method: 'HEAD', redirect: 'manual', credentials: 'omit' })
      ask.on('redirect', (_code, _method, to) => { done(/\/tag\/v(\d+(?:\.\d+)*)$/.exec(to)?.[1] ?? null); ask.abort() })
      ask.on('response', () => done(null))
      ask.on('error', fail)
      ask.end()
    })
  },
  prepareUpdate: (version) => update.prepare(version, (percent) => emit('updateProgress', percent)),

  async createProject({ dir, name, lang: _lang, files: list }) {
    const root = path.join(dir, name)
    if (existsSync(root) && (await fs.readdir(root)).length) throw new Error('exists')
    await fs.mkdir(root, { recursive: true })
    for (const f of list) {
      await fs.mkdir(path.dirname(path.join(root, f.name)), { recursive: true })
      await fs.writeFile(path.join(root, f.name), f.text)
    }
    const file = path.join(root, `${name}.cbp`)
    await fs.writeFile(file, cbp.newProjectXml(name, list.map((f) => f.name)))
    return loadProject(file)
  },
  loadProject,
  loadWorkspace: async (file) => cbp.readWorkspace(await fs.readFile(file, 'utf8'), file),
  addUnits: (file, paths) => editProject(file, (xml) => paths.reduce((x, p) => cbp.addUnit(x, relative(file, p)), xml)),
  removeUnit: (file, name) => editProject(file, (x) => cbp.removeUnit(x, name)),
  renameUnit: (file, name, to) => editProject(file, (x) => cbp.renameUnit(x, name, to)),
  updateProject: (file, target, change) => editProject(file, (x) => cbp.changeProject(x, target, change)),

  async build(req) {
    return build(req, req.kind === 'project' ? await loadProject(req.path) : null, await context())
  },
  cancelBuild,
  async compileCommands(sources, projects, targets) {
    const ctx = await context()
    if (!ctx.tools.ok) return {}
    const out: Record<string, { workingDirectory: string; compilationCommand: string[] }> = {}
    for (const f of sources) out[f] = { workingDirectory: path.dirname(f), compilationCommand: compileCommand(ctx, f, null, '') }
    for (const pf of projects) {
      const p = await loadProject(pf).catch(() => null)
      for (const u of p?.units ?? []) out[u.path] = { workingDirectory: p!.dir, compilationCommand: compileCommand(ctx, u.path, p, targets[pf] ?? p!.defaultTarget) }
    }
    return out
  },

  async runProgram(exe, args, cwd, cols, rows) {
    await fs.mkdir(cwd, { recursive: true })
    return runner.startProgram({ exe, args, cwd, cols, rows, tools: await tools() }, (s) => emit('runData', s), (e) => emit('runExit', e))
  },
  runInput(s) {
    if (debug) debugInput?.(s)
    else runner.runInput(s)
  },
  runResize(c, r) {
    if (debug) debugResize?.(c, r)
    else runner.runResize(c, r)
  },
  runAck: (n) => runner.runAck(n),
  runStop: () => runner.stopProgram(),
  runTest: async (exe, args, cwd, input, expected) => runner.runTest(exe, args, cwd, await tools(), input, expected),
  async loadTests(owner) {
    try {
      const data = JSON.parse(await fs.readFile(runner.testsFile(owner), 'utf8'))
      return (Array.isArray(data) ? data : []).filter((t): t is TestCase => typeof t?.input === 'string' && typeof t?.expected === 'string')
        .map((t) => ({ name: String(t.name ?? ''), input: t.input, expected: t.expected }))
    } catch {
      return []
    }
  },
  async saveTests(owner, tests) {
    const f = runner.testsFile(owner)
    if (tests.length) await fs.writeFile(f, JSON.stringify(tests, null, 2) + '\n')
    else await fs.rm(f, { force: true })
  },

  search: files.search,

  lspStart: async (root) => startServer(existsSync(root) ? root : app.getPath('home'), getSettings(), await tools(), (m) => emit('lsp', m), () => emit('lspExit', null)),
  lspSend: sendServer,

  async debugStart(o) {
    debug?.stop()
    runner.stopProgram()
    const t = await tools()
    if (!t.debugger) throw new Error('no-debugger')
    const env: Record<string, string> = {}
    for (const [k, v] of Object.entries(toolEnv(t))) if (v !== undefined) env[k] = v
    let me: Debugger | null = null
    const host = {
      tools: t, env,
      emit: (e: Events['debug']) => {
        if (debug !== me) return
        if (e.type === 'ended') debug = debugInput = debugResize = null
        emit('debug', e)
      },
      output: (s: string) => emit('runData', s),
      onInput: (f: (s: string) => void) => void (debugInput = f),
      onResize: (f: (c: number, r: number) => void) => void (debugResize = f)
    }
    debug = me = t.debugger.kind === 'gdb' ? new GdbDebugger(host) : new DapDebugger(host)
    try {
      await me.start(o)
    } catch (e) {
      me.stop()
      throw e
    }
  },
  debugAction: async (a) => debug?.action(a),
  debugRunTo: async (f, l) => debug?.runTo(f, l),
  debugStop: () => debug?.stop(),
  debugBreakpoints: async (f: string, l: Breakpoint[]) => debug?.setBreakpoints(f, l),
  debugVariables: async (f) => (debug ? debug.variables(f) : []),
  debugChildren: async (r) => (debug ? debug.children(r) : []),
  async debugEvaluate(e, f) {
    if (!debug) throw new Error('ended')
    return debug.evaluate(e, f)
  },

  setMenu(menu) {
    if (!mac) return
    const menuItem = (i: MenuItem): MenuItemConstructorOptions =>
      i.separator ? { type: 'separator' }
      : i.role ? { role: i.role as MenuItemConstructorOptions['role'], label: i.label }
      : i.items ? { label: i.label, enabled: i.items.length > 0, submenu: i.items.map(menuItem) }
      : {
          label: i.label, enabled: i.enabled !== false, accelerator: i.key, registerAccelerator: false,
          ...(i.checked !== undefined ? { type: 'checkbox' as const, checked: i.checked } : {}),
          click: () => emit('command', i.id!)
        }
    const template: MenuItemConstructorOptions[] = [{ role: 'appMenu' }, ...menu.map((m) => ({ label: m.label, submenu: m.items.map(menuItem) }))]
    Menu.setApplicationMenu(Menu.buildFromTemplate(template))
  },
  setTitleBar(bg, fg) {
    if (!mac) win?.setTitleBarOverlay({ color: bg, symbolColor: fg, height: 40 })
    win?.setBackgroundColor(bg)
  },
  closeNow(updating) {
    if (updating) update.apply()
    closing = true
    win?.close()
  }
}

ipcMain.handle('call', async (e, name: string, args: unknown[]) => {
  if (e.sender !== win?.webContents || !Object.hasOwn(api, name)) throw new Error('unknown call')
  return (api[name as keyof Api] as (...a: unknown[]) => unknown)(...args)
})

function createWindow() {
  closing = false
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 820, minHeight: 540, show: false,
    title: 'CePlus',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#2a2a2c' : '#f1f1f3',
    titleBarStyle: 'hidden',
    ...(mac ? { trafficLightPosition: { x: 14, y: 13 } } : { titleBarOverlay: { color: '#2a2a2c', symbolColor: '#d5d5d8', height: 40 } }),
    ...(process.platform === 'linux' ? { icon: shipped('icon.png') } : {}),
    webPreferences: { preload: path.join(import.meta.dirname, '../preload/index.cjs'), sandbox: true, contextIsolation: true, spellcheck: false }
  })
  win.once('ready-to-show', () => win?.show())
  win.on('close', (e) => {
    if (closing) return
    e.preventDefault()
    emit('closeRequested', null)
  })
  win.on('closed', () => {
    win = null
    ready = false
    debug?.stop()
    runner.stopProgram()
    cancelBuild()
    stopServer()
  })
  win.webContents.on('render-process-gone', () => (closing = true))
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(path.join(import.meta.dirname, '../renderer/index.html'))
}

function openPaths(list: string[]) {
  if (ready) for (const p of list) emit('openPath', p)
  else pendingPaths.push(...list)
  if (win) {
    if (win.isMinimized()) win.restore()
    win.focus()
  }
}

if (!process.env.CEPLUS_USER_DATA && !app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', (_e, argv, cwd) => openPaths(pathsFrom(argv, cwd)))
  app.on('open-file', (e, p) => {
    e.preventDefault()
    openPaths([p])
    if (app.isReady() && !win) createWindow()
  })
  // One window is the whole app, so closing it ends the app on macOS too.
  app.on('window-all-closed', () => app.quit())
  app.on('activate', () => {
    if (!win) createWindow()
  })
  void app.whenReady().then(() => {
    if (win32) app.setAppUserModelId('org.ceplus.ide')
    nativeTheme.themeSource = getSettings().theme
    if (!mac) Menu.setApplicationMenu(null)
    pendingPaths.push(...pathsFrom(process.argv, process.cwd()))
    createWindow()
    void update.cleanUp()
  })
}

