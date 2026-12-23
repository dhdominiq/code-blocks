import { COURSE, LESSONS, lessonText, type Lesson } from '../../shared/lessons'
import { EXAM, EXAM_DIR, examText, readAnswers, score, type ExamTask } from '../../shared/exam'
import { explainExit } from '../../shared/explain'
import { searchRegex } from '../../shared/search'
import { TEMPLATES } from '../../shared/templates'
import { isCode, isHeader, isSource, type Encoding, type BuildMode, type BuildRequest, type BuildResult, type Project, type SearchHit, type SearchQuery, type Session, type Settings } from '../../shared/types'
import { NUMBER } from './about'
import { api, basename, dirname, isWin, joinPath, on, samePath, validName } from './api'
import * as con from './console'
import * as ed from './editor'
import { t } from './i18n'
import { formatDocument, fromUri, refreshSymbols, sendCommands, startLsp } from './lsp'
import { ask, docOf, get, projectOf, sessionOf, set, targetOf, toast, useApp, type BottomTab, type SaveTarget, type TaskScore } from './store'

const fail = (e: unknown) => toast(e instanceof Error ? e.message : String(e), 'error')

/* ---- opening and saving ---- */

const remember = (p: string) => set((s) => ({ recent: [p, ...s.recent.filter((x) => !samePath(x, p))].slice(0, 20) }))

/** Files that have no name yet. They live in the program's own folder. */
const drafts = new Set<string>()

const inside = (p: string, dir: string | null) => !!dir && samePath(p.slice(0, dir.length), dir) && /[\\/]/.test(p.slice(dir.length, dir.length + 1) || dir.slice(-1))

const LIBRARY = /[\\/](include[\\/]c\+\+|MacOSX[^\\/]*\.sdk|lib[\\/]gcc|mingw(32|64)?[\\/]include|usr[\\/]include)[\\/]/i

export async function openPath(path: string, quiet = false): Promise<boolean> {
  if (/\.cbp$/i.test(path)) return openProject(path, quiet)
  if (/\.workspace$/i.test(path)) return openWorkspace(path)
  const have = get().docs.find((d) => samePath(d.path, path))
  if (have) {
    activate(have.path)
    return true
  }
  try {
    const f = await api.readFile(path)
    // The file may have been opened while it was being read.
    if (docOf(path)) { activate(path); return true }
    // Text loaded earlier for navigation, without a tab, may be out of date.
    if (ed.modelOf(path) && ed.modelOf(path)!.getValue().replace(/\r\n/g, '\n') !== f.text.replace(/\r\n/g, '\n')) ed.closeModel(path)
    const m = ed.openModel(path, f.text)
    const readOnly = LIBRARY.test(path)
    set((s) => ({ docs: [...s.docs, { path, encoding: f.encoding, eol: f.eol, mtime: f.mtime, dirty: false, readOnly, draft: drafts.has(path) }] }))
    ed.markSaved(path, m.getAlternativeVersionId())
    activate(path)
    if (!quiet && !readOnly && !drafts.has(path)) remember(path)
    if (f.encoding === 'windows-1250') toast(t('converted'), 'info', { label: t('convert'), run: () => void convertToUtf8(path) })
    return true
  } catch (e) {
    const msg = (e as Error).message
    if (/not-a-file/.test(msg)) return openFolder(path)
    if (!quiet) toast(/ENOENT/.test(msg) ? t('missing', path) : /binary/.test(msg) ? t('binary', basename(path)) : /too-large/.test(msg) ? t('tooLarge', basename(path)) : t('openFailed', basename(path)), 'error')
    if (/ENOENT/.test(msg)) set((s) => ({ recent: s.recent.filter((x) => x !== path) }))
    return false
  }
}

/** From now on new files are saved here, and the Files panel shows it. */
export async function openFolder(path: string): Promise<boolean> {
  set({ folder: path, side: 'files', sideOpen: true })
  remember(path)
  // An empty folder means a new start: a program ready for typing instead of an empty window.
  if (!get().docs.length && !(await api.listDir(path).catch(() => [])).some((e) => e.dir || isCode(e.name) || /\.(cbp|workspace)$/i.test(e.name))) await quickProgram()
  return true
}

async function convertToUtf8(path: string) {
  set((s) => ({ docs: s.docs.map((d) => (d.path === path ? { ...d, encoding: 'utf-8' } : d)) }))
  await save(path)
}

export function activate(path: string | null) {
  set({ active: path, symbols: [] })
  ed.showModel(path)
  const p = projectOf(path)
  if (p && p.file !== get().activeProject) set({ activeProject: p.file })
  // A file from inside the chosen folder does not change where the user works.
  if (path && !p && isCode(path) && !LIBRARY.test(path) && !drafts.has(path) && !inside(path, get().folder)) set({ folder: dirname(path) })
  void refreshSymbols()
  void loadTests()
}

export async function goToFile(path: string, line: number, col = 1, length = 0) {
  if (!(await openPath(path, true))) return void toast(t('missing', path), 'error')
  ed.goTo(line, col, length)
}

// Go to definition and "find usages" may lead to another file.
ed.monaco.editor.registerEditorOpener({
  async openCodeEditor(_from, resource, at) {
    const line = !at ? 1 : 'startLineNumber' in at ? at.startLineNumber : at.lineNumber
    const col = !at ? 1 : 'startColumn' in at ? at.startColumn : at.column
    await goToFile(fromUri(resource.toString()), line, col)
    return true
  }
})

const saving = new Map<string, Promise<boolean>>()
export function save(path = get().active, auto = false): Promise<boolean> {
  if (!path) return Promise.resolve(true)
  if (!auto && docOf(path)?.draft) return nameDraft(path).then((p) => p !== null)
  // Saves of one file run one after another, so an older text can never overwrite a newer one.
  const run = (saving.get(path) ?? Promise.resolve(true)).then(() => write(path, auto))
  saving.set(path, run)
  if (!auto) void run.then((ok) => ok && justSaved(path))
  return run
}
let savedTimer = 0
/** With automatic saving Ctrl+S has nothing left to do, but it should still answer. */
function justSaved(path: string) {
  set({ saved: basename(path) })
  clearTimeout(savedTimer)
  savedTimer = window.setTimeout(() => set({ saved: null }), 2500)
}
async function write(path: string, auto: boolean): Promise<boolean> {
  const d = docOf(path)
  if (!d || d.readOnly) return true
  if (!auto && get().settings.formatOnSave && isCode(path)) await formatDocument(path)
  const m = ed.modelOf(path)
  if (!m) return true
  const version = m.getAlternativeVersionId()
  try {
    const mtime = await api.writeFile(path, m.getValue(), d.encoding, d.eol)
    set((s) => ({ docs: s.docs.map((x) => (x.path === path ? { ...x, mtime } : x)) }))
    // A file without a name stays marked as unsaved, although its text is safe.
    if (!d.draft) ed.markSaved(path, version)
    return true
  } catch (e) {
    toast(t('saveFailed', basename(path), (e as Error).message), 'error')
    return false
  }
}
export async function saveAll(auto = false): Promise<boolean> {
  const dirty = get().docs.filter((d) => d.dirty)
  const r = await Promise.all(dirty.filter((d) => auto || !d.draft).map((d) => save(d.path, auto)))
  // Names are asked for one at a time.
  if (!auto) for (const d of dirty.filter((x) => x.draft)) if (!(await save(d.path))) return false
  return r.every(Boolean)
}
export async function saveAs() {
  const from = get().active
  if (!from) return
  if (docOf(from)?.draft) return void nameDraft(from)
  const to = (await askWhere(from, 'copy'))?.path
  if (!to) return
  if (samePath(to, from)) return void save(from)
  const d = docOf(from)!
  try {
    await newFile(to)
    await api.writeFile(to, ed.modelOf(from)!.getValue(), d.encoding, d.eol)
  } catch (e) {
    return void toast(t('saveFailed', basename(to), (e as Error).message), 'error')
  }
  const open = get().docs.find((x) => samePath(x.path, to))
  if (open) drop(open.path)
  await openPath(to)
  justSaved(to)
  set((s) => ({ folderTick: s.folderTick + 1 }))
}

const askWhere = (from: string, why?: 'run' | 'copy') => new Promise<SaveTarget | null>((done) => set({ dialog: { kind: 'save', from, why, done } }))
/** Creates the file and its folder when they are not there yet. */
const newFile = async (p: string) => { if ((await api.mtime(p)) === null) await api.createFile(p, '') }

/** Moves breakpoints and bookmarks to a new path. */
function moveMarks(from: string, to: string) {
  set((s) => {
    const breakpoints = { ...s.breakpoints }
    const bookmarks = { ...s.bookmarks }
    if (breakpoints[from]) breakpoints[to] = breakpoints[from]
    if (bookmarks[from]) bookmarks[to] = bookmarks[from]
    delete breakpoints[from]
    delete bookmarks[from]
    return { breakpoints, bookmarks }
  })
}

/** Asks for a name and a folder, then turns the draft into an ordinary file in the same tab. */
async function nameDraft(from: string, why?: 'run'): Promise<string | null> {
  const r = await askWhere(from, why)
  const d = docOf(from)
  const m = ed.modelOf(from)
  if (!r || !d || !m) return null
  const to = r.path
  let mtime = 0
  try {
    await newFile(to)
    mtime = await api.writeFile(to, m.getValue(), d.encoding, d.eol)
  } catch (e) {
    toast(t('saveFailed', basename(to), (e as Error).message), 'error')
    return null
  }
  const open = get().docs.find((x) => samePath(x.path, to))
  if (open) drop(open.path)
  const { cursor, active, testsOwner, tests } = get()
  moveMarks(from, to)
  const next = ed.openModel(to, m.getValue())
  set((s) => ({ docs: s.docs.map((x) => (x.path === from ? { ...x, path: to, mtime, dirty: false, draft: false } : x)), folderTick: s.folderTick + 1 }))
  ed.markSaved(to, next.getAlternativeVersionId())
  if (testsOwner === from && tests.length) await api.saveTests(to, tests).catch(fail)
  if (r.project) putProject(await api.addUnits(r.project, [to]))
  if (active === from) {
    activate(to)
    ed.goTo(cursor.line, cursor.col)
  }
  ed.closeModel(from)
  drafts.delete(from)
  void api.dropDraft(from)
  remember(to)
  justSaved(to)
  return to
}
/** The program about to be built needs a real file: its data files lie next to it. */
async function named(): Promise<boolean> {
  const sub = subjectOf()
  return !sub || !docOf(sub.path)?.draft || (await nameDraft(sub.path, 'run')) !== null
}
/** Another encoding or line ending, from the status bar. */
export async function changeFormat(path: string, patch: { encoding?: Encoding; eol?: string }) {
  set((s) => ({ docs: s.docs.map((d) => (d.path === path ? { ...d, ...patch } : d)) }))
  await save(path, true)
}

const autoTimers = new Map<string, number>()
ed.onModelChange((path) => {
  if (!docOf(path)) return void adopt(path)
  if (!get().settings.autoSave) return
  clearTimeout(autoTimers.get(path))
  autoTimers.set(path, window.setTimeout(() => docOf(path)?.dirty && void save(path, true), 1000))
})
/** A rename changed a file that has no tab yet: give it one, so the change is visible and saved. */
async function adopt(path: string) {
  const f = await api.readFile(path).catch(() => null)
  if (!f || docOf(path)) return
  set((s) => ({ docs: [...s.docs, { path, encoding: f.encoding, eol: f.eol, mtime: f.mtime, dirty: true, readOnly: false }] }))
  if (get().settings.autoSave) void save(path, true)
}

function drop(path: string) {
  const s = get()
  const i = s.docs.findIndex((d) => d.path === path)
  if (i < 0) return
  const docs = s.docs.filter((d) => d.path !== path)
  set({ docs, ...(drafts.has(path) ? {} : { closed: [path, ...s.closed.filter((x) => x !== path)].slice(0, 20) }) })
  if (s.active === path) activate(docs[Math.min(i, docs.length - 1)]?.path ?? null)
  ed.closeModel(path)
}

/** Asks about unsaved work. Returns the paths, some perhaps newly named, or null when the user cancels. */
async function settle(paths: string[]): Promise<string[] | null> {
  if (!(await settleFiles(paths.filter((p) => !docOf(p)?.draft)))) return null
  const out: string[] = []
  for (const p of paths) {
    const d = docOf(p)
    if (!d?.draft || !d.dirty) {
      out.push(p)
      continue
    }
    if (get().active !== p) activate(p)
    const r = await ask({
      title: t('saveQ', basename(p)), note: t('saveNote'),
      buttons: [{ id: 'cancel', label: t('cancel') }, { id: 'no', label: t('dontSave'), kind: 'danger' }, { id: 'yes', label: t('save'), kind: 'primary' }]
    })
    const now = r.id === 'yes' ? await nameDraft(p) : r.id === 'no' ? p : null
    if (!now) return null
    out.push(now)
  }
  return out
}
async function settleFiles(paths: string[]): Promise<boolean> {
  const dirty = paths.filter((p) => docOf(p)?.dirty)
  if (!dirty.length) return true
  if (get().settings.autoSave) return (await Promise.all(dirty.map((p) => save(p, true)))).every(Boolean)
  const r = await ask({
    title: dirty.length === 1 ? t('saveQ', basename(dirty[0])) : t('saveManyQ', dirty.length), note: t('saveNote'),
    buttons: [{ id: 'cancel', label: t('cancel') }, { id: 'no', label: t('dontSave'), kind: 'danger' }, { id: 'yes', label: t('save'), kind: 'primary' }]
  })
  if (r.id === 'yes') return (await Promise.all(dirty.map((p) => save(p)))).every(Boolean)
  return r.id === 'no'
}
export async function closeDocs(paths: string[]) {
  for (const p of (await settle(paths)) ?? []) forget(p)
}
/** Closes a tab; a draft nobody wanted to keep is gone with it. */
function forget(path: string) {
  drop(path)
  if (drafts.delete(path)) void api.dropDraft(path)
}

let checking = false
export async function checkDisk() {
  if (checking) return
  checking = true
  try {
    for (const d of get().docs) {
      const m = await api.mtime(d.path)
      const now = docOf(d.path)
      if (!now || m === null || m === now.mtime || Math.abs(m - now.mtime) < 2) continue
      const f = await api.readFile(d.path).catch(() => null)
      if (!f) continue
      const same = f.text.replace(/\r\n/g, '\n') === ed.modelOf(d.path)?.getValue().replace(/\r\n/g, '\n')
      let take = !now.dirty
      if (!same && now.dirty) {
        const r = await ask({ title: t('changedQ', basename(d.path)), note: t('changedNote'), buttons: [{ id: 'cancel', label: t('keepMine') }, { id: 'yes', label: t('reload'), kind: 'primary' }] })
        take = r.id === 'yes'
      }
      if (take || same) {
        ed.replaceText(d.path, f.text)
        ed.markSaved(d.path, ed.modelOf(d.path)!.getAlternativeVersionId())
      }
      set((s) => ({ docs: s.docs.map((x) => (x.path === d.path ? { ...x, mtime: f.mtime, ...(take ? { encoding: f.encoding, eol: f.eol } : {}) } : x)) }))
    }
    for (const p of get().projects) await reloadProject(p.file)
    set((s) => ({ folderTick: s.folderTick + 1 }))
  } finally {
    checking = false
  }
}

/* ---- creating ---- */

export async function quickProgram(template = 'hello', lang?: 'c' | 'cpp') {
  const x = TEMPLATES.find((a) => a.id === template) ?? TEMPLATES[0]
  try {
    const f = await api.newDraft(t('untitled'), lang ?? x.lang, x.code(get().settings.lang))
    drafts.add(f)
    await openPath(f)
    const m = ed.modelOf(f)!
    // Put the cursor inside main, where the user will want to type.
    const line = m.getLinesContent().findIndex((l) => /^\{/.test(l)) + 2
    ed.goTo(Math.min(line || 1, m.getLineCount()), 5)
  } catch (e) {
    fail(e)
  }
}

export async function createFiles(dir: string, files: { name: string; text: string }[], project: Project | null): Promise<boolean> {
  try {
    for (const f of files) await api.createFile(joinPath(dir, f.name), f.text)
  } catch (e) {
    toast(/EEXIST/.test((e as Error).message) ? t('exists') : (e as Error).message, 'error')
    return false
  }
  const paths = files.map((f) => joinPath(dir, f.name))
  if (project) putProject(await api.addUnits(project.file, paths))
  set((s) => ({ folderTick: s.folderTick + 1 }))
  for (const p of paths) await openPath(p)
  return true
}

/* ---- projects ---- */

function putProject(p: Project) {
  set((s) => ({ projects: s.projects.some((x) => x.file === p.file) ? s.projects.map((x) => (x.file === p.file ? p : x)) : [...s.projects, p] }))
  void sendCommands()
}
async function reloadProject(file: string) {
  const p = await api.loadProject(file).catch(() => null)
  const old = get().projects.find((x) => x.file === file)
  if (p && old && JSON.stringify(p) !== JSON.stringify(old)) putProject(p)
}

export async function openProject(file: string, quiet = false): Promise<boolean> {
  try {
    const p = await api.loadProject(file)
    putProject(p)
    set({ activeProject: p.file, side: 'files' })
    remember(file)
    if (!quiet) {
      const main = p.units.find((u) => /(^|\/)main\.(c|cpp|cc|cxx)$/i.test(u.name)) ?? p.units.find((u) => isSource(u.name)) ?? p.units[0]
      if (main && !p.units.some((u) => u.path === get().active)) await openPath(main.path, true)
    }
    return true
  } catch (e) {
    if (!quiet) toast(/ENOENT/.test((e as Error).message) ? t('missing', file) : t('badProject', basename(file)), 'error')
    return false
  }
}
async function openWorkspace(file: string): Promise<boolean> {
  try {
    const list = await api.loadWorkspace(file)
    let n = 0
    for (const p of list) if (await openProject(p, n > 0)) n++
    if (n) remember(file)
    return n > 0
  } catch {
    toast(t('badProject', basename(file)), 'error')
    return false
  }
}
export async function createProject(dir: string, name: string, lang: 'c' | 'cpp', text: string): Promise<boolean> {
  try {
    const p = await api.createProject({ dir, name, lang, files: [{ name: `main.${lang}`, text }] })
    await openProject(p.file)
    return true
  } catch (e) {
    toast(/exists/.test((e as Error).message) ? t('exists') : (e as Error).message, 'error')
    return false
  }
}
export async function closeProject(file: string) {
  const p = get().projects.find((x) => x.file === file)
  if (!p) return
  const inside = get().docs.filter((d) => p.units.some((u) => u.path === d.path)).map((d) => d.path)
  if (!(await settle(inside))) return
  for (const x of inside) drop(x)
  set((s) => {
    const projects = s.projects.filter((x) => x.file !== file)
    return { projects, activeProject: s.activeProject === file ? (projects[0]?.file ?? null) : s.activeProject }
  })
  void sendCommands()
}
export async function addExisting(file: string) {
  const p = get().projects.find((x) => x.file === file)
  if (!p) return
  const list = (await api.openDialog('addFiles', p.dir)).filter((x) => !/\.(cbp|workspace)$/i.test(x))
  if (list.length) putProject(await api.addUnits(file, list))
}
export async function removeUnit(file: string, name: string) {
  putProject(await api.removeUnit(file, name))
}
export async function updateProject(file: string, target: string, change: Parameters<typeof api.updateProject>[2]) {
  putProject(await api.updateProject(file, target, change))
}
export function setTarget(file: string, target: string) {
  set((s) => ({ target: { ...s.target, [file]: target } }))
  void sendCommands()
}

export async function renamePath(path: string) {
  if (docOf(path)?.draft) return void nameDraft(path)
  const old = basename(path)
  const r = await ask({
    title: t('rename'), input: { value: old, check: (v) => (validName(v) ? null : t('badName')) },
    buttons: [{ id: 'cancel', label: t('cancel') }, { id: 'ok', label: t('ok'), kind: 'primary' }]
  })
  const name = r.value.trim()
  if (r.id !== 'ok' || name === old) return
  const to = joinPath(dirname(path), name)
  const wasOpen = docOf(path)
  if (wasOpen && !(await save(path, true))) return
  try {
    await api.rename(path, to)
  } catch (e) {
    return void toast(/exists/.test((e as Error).message) ? t('exists') : (e as Error).message, 'error')
  }
  for (const p of get().projects) {
    const u = p.units.find((x) => x.path === path)
    if (u) putProject(await api.renameUnit(p.file, u.name, u.name.replace(/[^/]*$/, name)))
  }
  moveMarks(path, to)
  set((s) => ({ recent: s.recent.filter((x) => x !== path), folderTick: s.folderTick + 1 }))
  if (wasOpen) {
    drop(path)
    await openPath(to)
  }
}
export async function trashPath(path: string) {
  const r = await ask({ title: t('deleteQ', basename(path)), buttons: [{ id: 'cancel', label: t('cancel') }, { id: 'yes', label: t('deleteFile'), kind: 'danger' }] })
  if (r.id !== 'yes') return
  try {
    await api.trash(path)
  } catch (e) {
    return fail(e)
  }
  if (docOf(path)) drop(path)
  for (const p of get().projects) {
    const u = p.units.find((x) => x.path === path)
    if (u) putProject(await api.removeUnit(p.file, u.name))
  }
  set((s) => ({ folderTick: s.folderTick + 1, recent: s.recent.filter((x) => x !== path) }))
}

export async function swapHeader() {
  const p = get().active
  if (!p) return
  const stem = p.replace(/\.[^.\\/]+$/, '')
  const exts = isHeader(p) ? ['.cpp', '.c', '.cc', '.cxx'] : ['.h', '.hpp', '.hh', '.hxx']
  const name = basename(stem).toLowerCase()
  const inProject = projectOf(p)?.units.find((u) => exts.some((e) => basename(u.path).toLowerCase() === name + e))
  if (inProject) return void openPath(inProject.path)
  for (const e of exts) if ((await api.mtime(stem + e)) !== null) return void openPath(stem + e)
  toast(t('swapNone'))
}

/* ---- building and running ---- */

export interface Subject {
  kind: 'file' | 'project'
  path: string
  label: string
}
/**
 * What the Run button acts on. An open file that is not part of a project is run on its own, even
 * when a project is open: this avoids the classic Code::Blocks trap of running the wrong program.
 */
export function subjectOf(s = get()): Subject | null {
  const p = projectOf(s.active, s.projects)
  if (p) return { kind: 'project', path: p.file, label: p.title }
  if (s.active && isSource(s.active)) return { kind: 'file', path: s.active, label: basename(s.active) }
  const cur = s.projects.find((x) => x.file === s.activeProject)
  if (cur) return { kind: 'project', path: cur.file, label: cur.title }
  // With a data or header file in front, keep working with a source file from the same folder.
  const near = s.active && s.docs.find((d) => isSource(d.path) && dirname(d.path) === dirname(s.active!))
  return near ? { kind: 'file', path: near.path, label: basename(near.path) } : null
}

export function show(tab: BottomTab) {
  set({ bottom: tab, bottomOpen: true })
}

export async function buildNow(mode: BuildMode = 'build', target?: string): Promise<BuildResult | null> {
  if (get().building) return null
  if (get().tools?.ok && get().debug === 'off' && !(await named())) return null
  const s = get()
  if (s.building) return null
  if (!s.tools?.ok) {
    toast(t('noCompiler'), 'error', { label: t('settings'), run: () => set({ dialog: { kind: 'settings' } }) })
    return null
  }
  const sub = subjectOf(s)
  if (!sub) {
    toast(s.active && isHeader(s.active) ? t('headerOnly') : t('nothingToRun'), 'error')
    return null
  }
  if (s.debug !== 'off') {
    toast(t('stopFirst'), 'error')
    return null
  }
  // A running program locks its .exe on Windows, and two copies would only confuse.
  if (s.running && mode !== 'compile') await stopRun()
  set({ building: true, log: [], buildDiags: [] })
  ed.drawBuildMarkers([])
  try {
    if (!(await saveAll(true))) return null
    const project = s.projects.find((p) => p.file === sub.path)
    const req: BuildRequest = { kind: sub.kind, path: sub.path, mode, ...(project ? { target: target ?? targetOf(project) } : {}), ...(mode === 'compile' && s.active ? { source: s.active } : {}) }
    const r = await api.build(req)
    set({ buildDiags: r.diagnostics, ...(mode === 'compile' || mode === 'clean' ? {} : { lastBuild: r }) })
    ed.drawBuildMarkers(r.diagnostics)
    if (!r.ok && !r.cancelled) {
      show(r.diagnostics.length ? 'problems' : 'log')
      const first = r.diagnostics.find((d) => d.severity === 'error' && d.file && d.line)
      if (first) await goToFile(first.file, first.line, first.col)
    }
    return r
  } catch (e) {
    fail(e)
    return null
  } finally {
    set((x) => ({ building: false, folderTick: x.folderTick + 1 }))
  }
}

let stopped = false
async function launch(r: BuildResult) {
  if (!r.exe) return
  if (!r.runnable) return void toast(t('notRunnable'))
  show('console')
  con.reset()
  stopped = false
  set({ running: true })
  try {
    await api.runProgram(r.exe, r.args, r.cwd, ...con.size())
  } catch (e) {
    set({ running: false })
    fail(e)
  }
  con.focus()
}
export async function buildAndRun() {
  const r = await buildNow()
  if (r?.ok) await launch(r)
}
export async function runOnly() {
  const s = get()
  if (s.debug !== 'off') return void toast(t('stopFirst'), 'error')
  const sub = subjectOf(s)
  const r = s.lastBuild
  if (!sub || !r?.ok || !r.exe || (await api.mtime(r.exe)) === null || built !== `${sub.path}|${currentTarget(sub)}`) return buildAndRun()
  if (s.running) await stopRun()
  await launch(r)
}
let built = ''
const currentTarget = (s: Subject) => {
  const p = get().projects.find((x) => x.file === s.path)
  return p ? targetOf(p) : ''
}
useApp.subscribe((s, p) => {
  if (s.lastBuild !== p.lastBuild) {
    const sub = subjectOf(s)
    built = sub ? `${sub.path}|${currentTarget(sub)}` : ''
  }
})

function stopRun(): Promise<void> {
  if (!get().running) return Promise.resolve()
  stopped = true
  return new Promise((done) => {
    const off = on('runExit', () => {
      off()
      done()
    })
    void api.runStop()
    setTimeout(done, 3000)
  })
}
export function stop() {
  const s = get()
  if (s.building) void api.cancelBuild()
  if (s.debug !== 'off') void api.debugStop()
  else if (s.running) void stopRun()
}

on('runExit', (e) => {
  set((s) => ({ running: false, folderTick: s.folderTick + 1 }))
  const s = get()
  if (stopped) return con.note(t('processStopped'))
  const secs = (e.ms / 1000).toFixed(3)
  const code = `${e.code} (0x${(e.code >>> 0).toString(16).toUpperCase()})`
  con.note(e.signal ? t('processKilled', e.signal, secs) : t('processReturned', code, secs), e.signal || e.code ? 'bad' : 'good')
  const why = s.settings.examMode ? null : explainExit(e.code, e.signal, s.tools?.platform ?? '', s.settings.lang)
  if (why) con.note(why, 'hint')
})
on('buildLog', (lines) => set((s) => ({ log: [...s.log, ...lines] })))

export function jumpProblem(step: 1 | -1) {
  const list = problems().filter((d) => d.file && d.line)
  if (!list.length) return
  const s = get()
  const here = list.findIndex((d) => d.file === s.active && d.line === s.cursor.line)
  const d = list[(here + step + list.length) % list.length] ?? list[0]
  void goToFile(d.file, d.line, d.col)
}
/** Build messages, plus live ones for files the last build said nothing about. */
export function problems(s = get()) {
  const seen = new Set(s.buildDiags.map((d) => d.file))
  const live = Object.values(s.liveDiags).flat().filter((d) => docOf(d.file) && !seen.has(d.file))
  return [...s.buildDiags.filter((d) => d.severity !== 'note'), ...live]
}

useApp.subscribe((s, p) => {
  if (s.buildDiags !== p.buildDiags || s.liveDiags !== p.liveDiags || s.active !== p.active || s.settings !== p.settings) queueMicrotask(() => ed.drawInline(problems()))
})

/* ---- debugging ---- */

export async function debugStartOrContinue() {
  const s = get()
  if (s.debug === 'paused') return void debugDo('continue')
  if (s.debug !== 'off' || s.building) return
  await startDebug()
}
async function startDebug(toCursor = false) {
  if (get().tools?.ok && !(await named())) return
  const s = get()
  const extra = toCursor && s.active ? { file: s.active, line: s.cursor.line } : null
  if (s.tools?.ok && !s.tools.debugger) return void toast(t('noDebugger'), 'error', s.tools.installHint ? undefined : { label: t('settings'), run: () => set({ dialog: { kind: 'settings' } }) })
  const sub = subjectOf(s)
  const p = s.projects.find((x) => x.file === sub?.path)
  let target: string | undefined
  if (p) {
    const cur = p.targets.find((x) => x.name === targetOf(p))!
    const hasInfo = (x: { compiler: string[] }) => [...p.compiler, ...x.compiler].some((f) => /^-g/.test(f))
    const better = hasInfo(cur) ? cur : p.targets.find(hasInfo)
    if (better && better !== cur) toast(t('noDebugInfo', cur.name, better.name))
    target = (better ?? cur).name
  }
  const r = await buildNow('build', target)
  if (!r?.ok || !r.exe) return
  if (!r.runnable) return void toast(t('notRunnable'))
  show('console')
  con.reset()
  if (isWin) con.note(t('debugWindow'), 'hint')
  const breakpoints = Object.fromEntries(Object.entries(get().breakpoints).map(([f, l]) => [f, [...l]]))
  if (extra && !breakpoints[extra.file]?.some((b) => b.line === extra.line)) {
    breakpoints[extra.file] = [...(breakpoints[extra.file] ?? []), { line: extra.line }]
    once = extra.file
  }
  set({ debug: 'starting', frames: [], frame: 0, crash: null })
  const [cols, rows] = con.size()
  try {
    await api.debugStart({ exe: r.exe, args: r.args, cwd: r.cwd, breakpoints, cols, rows })
  } catch (e) {
    set({ debug: 'off', frames: [], crash: null })
    toast(t('debugFailed', (e as Error).message), 'error')
  }
}
/** File holding the one-time "run to cursor" stop used to start the session. */
let once: string | null = null

export async function debugDo(a: 'continue' | 'next' | 'stepIn' | 'stepOut' | 'pause') {
  const d = get().debug
  if (d === 'off' && a !== 'continue' && a !== 'pause') return startDebug()
  if (a === 'pause' ? d !== 'running' : d !== 'paused') return
  if (a !== 'pause') set({ debug: 'running', crash: null })
  await api.debugAction(a).catch(fail)
}
export async function runToCursor() {
  const s = get()
  if (!s.active) return
  if (s.debug === 'off') return startDebug(true)
  if (s.debug !== 'paused') return
  set({ debug: 'running', crash: null })
  await api.debugRunTo(s.active, s.cursor.line).catch(fail)
}
on('debug', (e) => {
  if (e.type === 'running') return set((s) => (s.debug === 'paused' || s.debug === 'starting' ? { debug: 'running' } : {}))
  if (e.type === 'message') return void toast(e.text, 'error')
  if (e.type === 'ended') {
    once = null
    set({ debug: 'off', frames: [], frame: 0, crash: null })
    con.note(t('debugEnded') + (e.code === null ? '' : ` (${e.code})`))
    return
  }
  const own = e.frames.findIndex((f) => f.file && !LIBRARY.test(f.file))
  const frame = own < 0 ? Math.max(0, e.frames.findIndex((f) => f.file)) : own
  set((s) => ({ debug: 'paused', frames: e.frames, frame, stops: s.stops + 1, crash: e.signal ?? null }))
  if (once) {
    void api.debugBreakpoints(once, get().breakpoints[once] ?? []).catch(() => null)
    once = null
  }
  void showFrame(frame)
})
export async function showFrame(i: number) {
  const f = get().frames[i]
  if (!f) return
  set({ frame: i })
  if (f.file) {
    if (docOf(f.file) || (await openPath(f.file, true))) {
      activate(f.file)
      ed.goTo(f.line)
      ed.drawDebugLine()
    }
  }
}

/* ---- tests ---- */

export async function loadTests() {
  const owner = subjectOf()?.path ?? null
  if (owner === get().testsOwner) return
  set({ testsOwner: owner, tests: [], results: [] })
  if (!owner) return
  const tests = await api.loadTests(owner)
  if (get().testsOwner === owner) set({ tests, results: tests.map(() => null) })
}
let testTimer = 0
export function setTests(tests: ReturnType<typeof get>['tests'], results: ReturnType<typeof get>['results']) {
  set({ tests, results })
  clearTimeout(testTimer)
  const owner = get().testsOwner
  if (owner) testTimer = window.setTimeout(() => void api.saveTests(owner, tests).catch(fail), 400)
}
export async function runTests() {
  show('tests')
  await loadTests()
  if (get().tests.length && !(await named())) return
  await loadTests()
  if (!get().tests.length || get().testing) return
  const r = await buildNow()
  if (!r?.ok || !r.exe || !r.runnable) return
  show('tests')
  set((s) => ({ testing: true, results: s.tests.map(() => null) }))
  const { tests, testsOwner } = get()
  for (let i = 0; i < tests.length && get().testsOwner === testsOwner; i++) {
    const x = await api.runTest(r.exe, r.args, r.cwd, tests[i].input, tests[i].expected).catch(() => null)
    set((s) => ({ results: s.results.map((o, n) => (n === i ? x : o)) }))
  }
  set({ testing: false })
}

/* ---- lessons ---- */

const lessonOf = (id: string) => LESSONS.find((l) => l.id === id)!
/** Where the student's copy of a lesson lives. Each language has its own folder. */
function lessonPaths(l: Lesson) {
  const { lang, workFolder } = get().settings
  const text = lessonText(l, lang)
  const dir = joinPath(workFolder, COURSE[lang === 'pl' ? 0 : 1])
  const root = text.project ? joinPath(dir, l.name) : dir
  const main = joinPath(root, text.files[0].name)
  return { text, dir, root, main, owner: text.project ? joinPath(root, `${l.name}.cbp`) : main }
}
export async function openLesson(id: string): Promise<boolean> {
  const l = lessonOf(id)
  const x = lessonPaths(l)
  try {
    for (const f of l.data ?? []) if ((await api.mtime(joinPath(x.root, f.name))) === null) await api.createFile(joinPath(x.root, f.name), f.text)
    if ((await api.mtime(x.owner)) === null) {
      if (x.text.project) await api.createProject({ dir: x.dir, name: l.name, lang: 'cpp', files: x.text.files })
      else {
        // Work from the shorter course of version 1.0 continues under the new name.
        const before = l.was ? await api.readFile(joinPath(x.root, `${l.was}.cpp`)).catch(() => null) : null
        await api.createFile(x.main, before?.text.replaceAll('11-numbers.txt', 'dane.txt') ?? x.text.files[0].text)
      }
      set((s) => ({ folderTick: s.folderTick + 1 }))
    }
  } catch (e) {
    fail(e)
    return false
  }
  if (x.text.project && !get().projects.some((p) => samePath(p.file, x.owner)) && !(await openProject(x.owner, true))) return false
  if (!(await openPath(x.main, true))) return false
  set({ lesson: id, side: 'learn', sideOpen: true })
  return true
}
/** Runs the lesson's own tests and remembers a finished lesson. */
export async function checkLesson(id: string) {
  if (get().testing || get().building || !(await openLesson(id))) return
  const x = lessonPaths(lessonOf(id))
  await api.saveTests(x.owner, x.text.tests)
  set({ testsOwner: null })
  await runTests()
  const s = get()
  if (s.testsOwner !== x.owner || !s.results.length || !s.results.every((r) => r?.status === 'pass') || s.settings.lessonsDone.includes(id)) return
  set({ settings: await api.setSettings({ lessonsDone: [...s.settings.lessonsDone, id] }) })
}
export async function resetLesson(id: string) {
  const r = await ask({ title: t('lessonResetQ'), note: t('lessonResetNote'), buttons: [{ id: 'cancel', label: t('cancel') }, { id: 'yes', label: t('lessonReset'), kind: 'danger' }] })
  if (r.id !== 'yes' || !(await openLesson(id))) return
  const l = lessonOf(id)
  const x = lessonPaths(l)
  for (const f of [...x.text.files, ...(l.data ?? [])]) {
    const path = joinPath(x.root, f.name)
    if (docOf(path)) {
      // Through the editor, so Undo can still bring the old text back.
      ed.replaceText(path, f.text)
      await save(path, true)
    } else await api.writeFile(path, f.text, 'utf-8', '\n').catch(fail)
  }
  set({ results: get().tests.map(() => null) })
}

export const focusEditor = () => setTimeout(() => ed.editor?.focus())
/** The introduction needs an open program to point at. */
export async function startTour() {
  if (!get().docs.length) await quickProgram()
  set({ tour: 0, dialog: null, bottomOpen: true, sideOpen: true })
}

/* ---- search ---- */

const openTexts = () => Object.fromEntries(get().docs.map((d) => [d.path, ed.modelOf(d.path)?.getValue() ?? '']))
export function findInFiles(q: SearchQuery): Promise<SearchHit[]> {
  const s = get()
  const files = [...new Set([...s.projects.flatMap((p) => p.units.map((u) => u.path)), ...s.docs.filter((d) => !d.readOnly).map((d) => d.path)])]
  return api.search(q, s.projects.length ? [] : s.folder ? [s.folder] : [], files, openTexts())
}
export async function replaceInFiles(q: SearchQuery, by: string, files: string[]) {
  const re = searchRegex(q)
  for (const f of files) {
    const m = ed.modelOf(f)
    const change = (text: string) => (q.regex ? text.replace(re, by) : text.replace(re, () => by))
    // Line by line, exactly like the search itself.
    const lines = (text: string) => text.split(/(\r?\n)/).map((x, i) => (i % 2 ? x : change(x))).join('')
    if (m && docOf(f)) {
      ed.replaceText(f, lines(m.getValue()))
      await save(f, true)
    } else {
      const r = await api.readFile(f).catch(() => null)
      if (r) await api.writeFile(f, lines(r.text), r.encoding, r.eol).catch(fail)
    }
  }
}

/* ---- settings and start-up ---- */

export async function changeSettings(patch: Partial<Settings>) {
  const settings = await api.setSettings(patch)
  set({ settings })
  ed.applySettings()
  applyTheme()
  if ('compilerPath' in patch) await refreshTools()
  else if ('braceStyle' in patch) void startLsp()
  else if (['cppStandard', 'cStandard', 'warnings', 'defines', 'extraFlags'].some((k) => k in patch)) void sendCommands()
  if ('examMode' in patch || 'liveErrors' in patch || 'lang' in patch) {
    void startLsp()
    ed.drawBuildMarkers(get().buildDiags)
  }
}
export async function refreshTools() {
  const tools = await api.getToolchain(true)
  set({ tools })
  await startLsp()
}
export function applyTheme() {
  const dark = ed.isDark()
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.lang = get().settings.lang
  void api.setTitleBar(dark ? '#2a2a2c' : '#f1f1f3', dark ? '#d5d5d8' : '#3a3a3d')
  con.theme(dark)
}

async function restore(x: Session) {
  for (const p of x.projects) await openProject(p, true)
  for (const f of x.files) await openPath(f, true)
  if (x.activeProject && get().projects.some((p) => p.file === x.activeProject)) set({ activeProject: x.activeProject })
  if (x.active && docOf(x.active)) activate(x.active)
}
/** "Continue" in the start window. */
export async function goOn() {
  const x = get().previous
  set({ dialog: null, previous: null })
  if (x) await restore(x)
}

export async function start() {
  const [settings, session, left, given] = await Promise.all([api.getSettings(), api.getSession(), api.drafts(), api.startupFiles()])
  for (const p of left) drafts.add(p)
  set({
    settings, recent: session.recent, target: session.target, breakpoints: session.breakpoints, bookmarks: session.bookmarks, watches: session.watches,
    folder: settings.workFolder
  })
  applyTheme()
  ed.applySettings()
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); ed.applySettings() })
  const tools = api.getToolchain().then((x) => set({ tools: x }))
  // The folder may have been deleted, or be on a drive that is not there today.
  if (session.folder && (await api.listDir(session.folder).catch(() => null))) set({ folder: session.folder })
  const known = session.files.length + session.recent.length + session.projects.length > 0
  // An exam in progress goes straight back to its files.
  const askFirst = settings.startScreen === 'ask' && !settings.exam && !given.length
  if (!askFirst) await restore(session)
  // Text that was never given a name survives a crash.
  for (const p of left) if (await openPath(p, true)) ed.markSaved(p, -1)
  if (askFirst && session.files.length + session.projects.length > 0 && !left.length) set({ previous: session })
  // Only now may the first change of the state be written over the old session.
  let timer = 0
  let last = JSON.stringify(sessionOf(get()))
  useApp.subscribe((s) => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      const now = JSON.stringify(sessionOf(s))
      if (now !== last) void api.setSession(sessionOf(s))
      last = now
    }, 500)
  })
  for (const f of given) await openPath(f)
  if (left.length) toast(t('recovered'))
  const empty = !get().docs.length && !get().projects.length
  if (askFirst && empty) set({ dialog: { kind: 'start' } })
  // Without the start window, the very first start shows a ready program.
  else if (!known && !settings.tourDone && empty) await quickProgram()
  set({ ready: true })
  if (!settings.tourDone) tourWhenFree()
  if (settings.exam) set({ side: 'exam', sideOpen: true })
  watchClock()
  void lookForUpdate()
  await tools
  await startLsp()
}
const updatePage = () => void api.openLink('https://ceplus.dominikpala.com/#download')
on('updateProgress', (n) => get().updating !== null && set({ updating: n }))
export async function getUpdate() {
  const v = get().update
  if (!v || get().updating !== null) return
  set({ updating: 0 })
  toast(t(isWin ? 'updateStartedWin' : 'updateStarted', v))
  try {
    if (!(await api.prepareUpdate(v))) {
      toast(t('updateByHand'))
      return updatePage()
    }
    // Nothing the user is in the middle of ends by itself.
    const { settings, running, debug, dialog, ask } = get()
    if (settings.examMode) return
    if (running || debug !== 'off' || dialog || ask) return toast(t('updateWaits', v), 'info', { label: t('updateRestart'), run: () => void restart() })
    await restart()
  } catch {
    updateFailed()
  } finally {
    set({ updating: null })
  }
}
const restart = () => quit(true).catch(updateFailed)
const updateFailed = () => toast(t('updateFailed'), 'error', { label: t('updateWeb'), run: updatePage })
/** Without internet nothing happens. The message comes once for each version, the button in the status bar stays. */
async function lookForUpdate() {
  const v = await api.newestVersion().catch(() => null)
  if (!v || v.localeCompare(NUMBER, 'en', { numeric: true }) <= 0) return
  set({ update: v })
  if (get().settings.examMode || localStorage.getItem('toldAbout') === v) return
  localStorage.setItem('toldAbout', v)
  toast(t('updateReady', v), 'info', { label: t('updateGet'), run: () => void getUpdate() })
}
/** The introduction waits until the start window and the dialogs opened from it are closed. */
function tourWhenFree() {
  const free = () => !get().dialog && !get().ask
  const go = () => { if (free() && get().tour === null) void startTour() }
  if (free()) return go()
  let wait = 0
  const off = useApp.subscribe(() => {
    clearTimeout(wait)
    if (free()) wait = window.setTimeout(() => { if (free()) { off(); go() } }, 350)
  })
}
on('openPath', (p) => {
  if (get().dialog?.kind === 'start') set({ dialog: null })
  void openPath(p)
})
on('closeRequested', () => void quit())
let quitting = false
export async function quit(updating = false) {
  if (quitting) return
  quitting = true
  try {
    const kept = await settle(get().docs.map((d) => d.path))
    if (!kept) return
    for (const p of kept) if (docOf(p)?.draft) forget(p)
    await api.setSession(sessionOf(get())).catch(() => null)
    await api.closeNow(updating)
  } finally {
    quitting = false
  }
}
window.addEventListener('focus', () => get().ready && void checkDisk())
window.addEventListener('blur', () => get().settings.autoSave && void saveAll(true))

/* ---- going back to earlier places, as with the browse tracker of Code::Blocks ---- */

let trail: { path: string; line: number }[] = []
let here = -1
let spotTimer = 0
let jumping = false
const showTrail = () => set({ trail: [here, trail.length] })
useApp.subscribe((s, p) => {
  if (s.cursor === p.cursor && s.active === p.active) return
  // Another file counts at once, a move inside one when it settles.
  if (s.active !== p.active) return void queueMicrotask(spot)
  clearTimeout(spotTimer)
  spotTimer = window.setTimeout(spot, 150)
})
function spot() {
  clearTimeout(spotTimer)
  const { active, cursor } = get()
  if (!active || jumping) return
  const last = trail[here]
  // Moving about in one place is not a visit to a new one.
  if (last?.path === active && Math.abs(last.line - cursor.line) < 10) return void (last.line = cursor.line)
  trail = [...trail.slice(0, here + 1), { path: active, line: cursor.line }].slice(-50)
  here = trail.length - 1
  showTrail()
}
export async function visit(step: 1 | -1) {
  spot()
  const x = trail[here + step]
  if (!x) return
  jumping = true
  here += step
  if (docOf(x.path) || (await openPath(x.path, true))) {
    activate(x.path)
    ed.goTo(x.line)
  } else {
    trail.splice(here, 1)
    here = Math.min(here, trail.length - 1)
  }
  showTrail()
  setTimeout(() => (jumping = false), 250)
}

export async function saveWorkspace() {
  const { projects, activeProject } = get()
  if (!projects.length) return
  const to = await api.saveDialog(joinPath(dirname(projects[0].dir), `${projects[0].title}.workspace`))
  if (!to) return
  const file = /\.workspace$/i.test(to) ? to : `${to}.workspace`
  await api.saveWorkspace(file, basename(file).replace(/\.workspace$/i, ''), projects.map((p) => p.file), activeProject).then(() => { remember(file); justSaved(file) }, fail)
}
export function printFile() {
  const { active } = get()
  const m = active && ed.modelOf(active)
  if (m) void api.print(basename(active), m.getValue()).catch(fail)
}
/** Adds the selected expression, or the word at the cursor, to the watches. */
export function watchSelection() {
  const x = ed.selectedWord()
  if (x && !get().watches.includes(x)) set((s) => ({ watches: [...s.watches, x] }))
  if (x) toast(t('watchAdded', x))
}

/* ---- exam tasks ---- */

export const examFile = (task: ExamTask) => {
  const { lang, workFolder } = get().settings
  const root = joinPath(workFolder, EXAM_DIR[lang === 'pl' ? 0 : 1], task.name[lang === 'pl' ? 0 : 1])
  return { root, main: joinPath(root, `${task.name[lang === 'pl' ? 0 : 1]}.cpp`), result: joinPath(root, examText(task, lang).result) }
}
export async function openExamTask(id: string): Promise<boolean> {
  const task = EXAM.find((x) => x.id === id)!
  const { root, main } = examFile(task)
  const text = examText(task, get().settings.lang)
  try {
    for (const f of [{ name: text.dataFile, text: text.data }, { name: text.sampleFile, text: text.sample }]) if ((await api.mtime(joinPath(root, f.name))) === null) await api.createFile(joinPath(root, f.name), f.text)
    if ((await api.mtime(main)) === null) await api.createFile(main, text.start)
  } catch (e) {
    fail(e)
    return false
  }
  if (!(await openPath(main, true))) return false
  set((s) => ({ examTask: id, side: 'exam', sideOpen: true, examScore: s.examTask === id ? s.examScore : null }))
  return true
}
async function judge(id: string): Promise<TaskScore> {
  const task = EXAM.find((x) => x.id === id)!
  const none = (problem: TaskScore['problem']): TaskScore => ({ id, points: task.parts.map(() => 0), got: task.parts.map(() => ''), problem })
  if (!(await openExamTask(id))) return none('build')
  const { root, result } = examFile(task)
  const text = examText(task, get().settings.lang)
  // The original data, in case it was changed by accident, and no answers from an earlier run.
  await api.writeFile(joinPath(root, text.dataFile), text.data, 'utf-8', '\n')
  await api.writeFile(result, '', 'utf-8', '\n')
  const r = await buildNow()
  if (!r?.ok || !r.exe) return none('build')
  const run = await api.runTest(r.exe, r.args, r.cwd, '', '')
  if (run.status === 'timeout') return none('timeout')
  const got = readAnswers(await api.readFile(result).then((f) => f.text, () => ''), task.parts.length)
  set((s) => ({ folderTick: s.folderTick + 1 }))
  void checkDisk()
  if (got.every((x) => !x)) return none(run.status === 'crash' ? 'crash' : 'nofile')
  return { id, points: score(task, got), got, problem: null }
}
const keepBest = async (list: TaskScore[]) => {
  const best = { ...get().settings.examBest }
  const sum = (p?: number[]) => (p ?? [-1]).reduce((a, b) => a + b, 0)
  for (const x of list) if (sum(x.points) > sum(best[x.id])) best[x.id] = x.points
  set({ settings: await api.setSettings({ examBest: best }) })
}
export async function checkExamTask(id: string) {
  if (get().checking || get().building) return
  set({ checking: true, examScore: null })
  try {
    const examScore = await judge(id)
    set({ examScore })
    await keepBest([examScore])
  } catch (e) {
    fail(e)
  } finally {
    set({ checking: false })
  }
}
export async function resetExamTask(id: string) {
  const r = await ask({ title: t('lessonResetQ'), note: t('examResetNote'), buttons: [{ id: 'cancel', label: t('cancel') }, { id: 'yes', label: t('lessonReset'), kind: 'danger' }] })
  if (r.id !== 'yes' || !(await openExamTask(id))) return
  await rewrite(id)
  set({ examScore: null })
}
async function rewrite(id: string) {
  const task = EXAM.find((x) => x.id === id)!
  const { main } = examFile(task)
  if (docOf(main)) {
    ed.replaceText(main, examText(task, get().settings.lang).start)
    await save(main, true)
  } else if ((await api.mtime(main)) !== null) await api.writeFile(main, examText(task, get().settings.lang).start, 'utf-8', '\n').catch(fail)
}
/** A mock exam starts with clean files; earlier solutions of these tasks are kept next to them. */
export async function startExam(tasks: string[], minutes: number) {
  if (get().debug !== 'off' || get().building || get().checking) return void toast(t('stopFirst'), 'error')
  if (get().running) await stopRun()
  for (const id of tasks) {
    const task = EXAM.find((x) => x.id === id)!
    const { main } = examFile(task)
    const old = await api.readFile(main).catch(() => null)
    if (old && old.text.replace(/\r\n/g, '\n') !== examText(task, get().settings.lang).start) {
      let n = 1
      while ((await api.mtime(main.replace(/\.cpp$/, `-${n}.cpp`))) !== null) n++
      await api.createFile(main.replace(/\.cpp$/, `-${n}.cpp`), old.text)
      await rewrite(id)
    }
  }
  set({ dialog: null, examScore: null })
  const hintsOff = get().settings.examMode
  if (!(await openExamTask(tasks[0]))) return
  await changeSettings({ examMode: true, exam: { tasks, start: Date.now(), minutes, hintsOff } })
}
export async function finishExam(timeUp = false) {
  const x = get().settings.exam
  if (!x || get().checking) return
  if (!timeUp) {
    const r = await ask({ title: t('examEndQ'), note: t('examEndNote'), buttons: [{ id: 'cancel', label: t('examGoOn') }, { id: 'yes', label: t('examEnd'), kind: 'primary' }] })
    if (r.id !== 'yes' || !get().settings.exam || get().checking) return
  }
  // The question may still be open when the time runs out.
  if (timeUp) get().ask?.done('cancel', '')
  const minutes = Math.min(x.minutes, Math.max(1, Math.round((Date.now() - x.start) / 60000)))
  set({ checking: true })
  try {
    if (get().debug !== 'off') {
      stop()
      for (let i = 0; i < 50 && get().debug !== 'off'; i++) await new Promise((r) => setTimeout(r, 100))
    }
    const list: TaskScore[] = []
    for (const id of x.tasks) {
      // A task that cannot be checked must not keep the exam from ending.
      list.push(await judge(id).catch((e): TaskScore => (fail(e), { id, points: EXAM.find((y) => y.id === id)!.parts.map(() => 0), got: [], problem: 'build' })))
    }
    await keepBest(list)
    await changeSettings({ exam: null, examMode: x.hintsOff })
    set({ examTask: null, examScore: null, dialog: { kind: 'examResult', result: { tasks: list, minutes, timeUp } } })
  } catch (e) {
    fail(e)
  } finally {
    set({ checking: false })
  }
}
function watchClock() {
  setInterval(() => {
    const x = get().settings.exam
    if (x && !get().checking && !get().building && Date.now() > x.start + x.minutes * 60000) void finishExam(true)
  }, 1000)
}
