import * as monaco from 'monaco-editor/editor/editor.api'
import 'monaco-editor/features/register.all'
// Not part of register.all, although editor.main includes it: colours sent by clangd.
import 'monaco-editor/editor/contrib/semanticTokens/browser/documentSemanticTokens'
import 'monaco-editor/languages/definitions/cpp/register'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import { SNIPPETS } from '../../shared/templates'
import { isC, isCode, type Diagnostic } from '../../shared/types'
import { explain } from '../../shared/explain'
import { api, isMac } from './api'
import { t } from './i18n'
import { ask, docOf, get, set, useApp } from './store'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }
export { monaco }

const models = new Map<string, monaco.editor.ITextModel>()
const views = new Map<string, monaco.editor.ICodeEditorViewState | null>()
const savedVersion = new Map<string, number>()
const marks = new Map<string, string[]>()
export let editor: monaco.editor.IStandaloneCodeEditor | null = null
let current: string | null = null

export const pathOf = (m: monaco.editor.ITextModel) => [...models].find(([, x]) => x === m)?.[0] ?? null
export const modelOf = (p: string) => models.get(p) ?? null
export const allModels = () => models

type Listener = (path: string) => void
const changed: Listener[] = []
const opened: Listener[] = []
const disposed: Listener[] = []
export const onModelChange = (f: Listener) => void changed.push(f)
export const onModelOpen = (f: Listener) => void opened.push(f)
export const onModelClose = (f: Listener) => void disposed.push(f)

export function openModel(path: string, text: string) {
  const old = models.get(path)
  if (old) return old
  const lang = isC(path) ? 'c' : isCode(path) ? 'cpp' : 'plaintext'
  const uri = monaco.Uri.file(path)
  monaco.editor.getModel(uri)?.dispose()
  const m = monaco.editor.createModel(text, lang, uri)
  m.updateOptions({ tabSize: get().settings.tabSize, insertSpaces: true })
  models.set(path, m)
  savedVersion.set(path, m.getAlternativeVersionId())
  m.onDidChangeContent(() => {
    const dirty = m.getAlternativeVersionId() !== savedVersion.get(path)
    if (docOf(path) && docOf(path)!.dirty !== dirty) set((s) => ({ docs: s.docs.map((d) => (d.path === path ? { ...d, dirty } : d)) }))
    readMarks(path)
    monaco.editor.setModelMarkers(m, 'build', [])
    // The last build's messages no longer fit the edited text; live ones take over.
    const s = get()
    if (s.lsp === 'on' && s.settings.liveErrors && !s.settings.examMode && s.buildDiags.some((d) => d.file === path)) set({ buildDiags: s.buildDiags.filter((d) => d.file !== path) })
    for (const f of changed) f(path)
  })
  drawMarks(path)
  for (const f of opened) f(path)
  return m
}
export function closeModel(path: string) {
  const m = models.get(path)
  if (!m) return
  if (current === path) {
    current = null
    editor?.setModel(null)
  }
  models.delete(path)
  views.delete(path)
  savedVersion.delete(path)
  marks.delete(path)
  for (const f of disposed) f(path)
  m.dispose()
}
export function markSaved(path: string, version: number) {
  savedVersion.set(path, version)
  const m = models.get(path)
  const dirty = !!m && m.getAlternativeVersionId() !== version
  set((s) => ({ docs: s.docs.map((d) => (d.path === path ? { ...d, dirty } : d)) }))
}
export function replaceText(path: string, text: string) {
  const m = models.get(path)
  if (!m || m.getValue() === text) return
  m.pushEditOperations([], [{ range: m.getFullModelRange(), text }], () => null)
}

export function showModel(path: string | null) {
  if (!editor || current === path) return
  if (current && models.has(current)) views.set(current, editor.saveViewState())
  current = path
  const m = path ? models.get(path) : null
  editor.setModel(m ?? null)
  if (!m || !path) return
  editor.updateOptions({ readOnly: !!docOf(path)?.readOnly })
  const v = views.get(path)
  if (v) editor.restoreViewState(v)
  // Changing the model does not count as moving the cursor.
  const at = editor.getPosition()
  if (at) set({ cursor: { line: at.lineNumber, col: at.column } })
  drawDebugLine()
}
export function goTo(line: number, col = 1, length = 0) {
  if (!editor) return
  if (length) editor.setSelection({ startLineNumber: line, startColumn: col, endLineNumber: line, endColumn: col + length })
  else editor.setPosition({ lineNumber: line, column: col })
  editor.revealLineInCenterIfOutsideViewport(line)
  editor.focus()
}
export const focus = () => editor?.focus()
export const act = (id: string) => {
  editor?.focus()
  editor?.trigger('menu', id, null)
}

/* ---- breakpoints and bookmarks: decorations move with the text, the store follows ---- */

const BREAK = 'mark-break'
const BREAK_IF = 'mark-break-if'
const BOOK = 'mark-book'

export function drawMarks(path: string) {
  const m = models.get(path)
  if (!m) return
  const s = get()
  const last = m.getLineCount()
  const line = (n: number, cls: string, whole: string): monaco.editor.IModelDeltaDecoration => ({
    range: new monaco.Range(Math.min(n, last), 1, Math.min(n, last), 1),
    options: {
      glyphMarginClassName: cls, isWholeLine: true, className: whole, stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
      ...(cls === BOOK ? { overviewRuler: { color: '#4c8dff', position: monaco.editor.OverviewRulerLane.Left } } : {})
    }
  })
  const list = [
    ...(s.breakpoints[path] ?? []).map((b) => line(b.line, b.condition ? BREAK_IF : BREAK, 'line-break')),
    ...(s.bookmarks[path] ?? []).map((n) => line(n, BOOK, ''))
  ]
  marks.set(path, m.deltaDecorations(marks.get(path) ?? [], list))
}
function readMarks(path: string) {
  const m = models.get(path)
  const ids = marks.get(path)
  if (!m || !ids?.length) return
  const bps = get().breakpoints[path] ?? []
  const books = get().bookmarks[path] ?? []
  const lines = ids.map((id) => m.getDecorationRange(id)?.startLineNumber ?? 1)
  const nextB = bps.map((b, i) => ({ ...b, line: lines[i] })).filter((b, i, a) => a.findIndex((x) => x.line === b.line) === i)
  const nextK = [...new Set(books.map((_, i) => lines[bps.length + i]))]
  const moved = nextB.length !== bps.length || nextB.some((b, i) => b.line !== bps[i].line) || nextK.length !== books.length || nextK.some((n, i) => n !== books[i])
  if (!moved) return
  set((s) => ({ breakpoints: { ...s.breakpoints, [path]: nextB }, bookmarks: { ...s.bookmarks, [path]: nextK } }))
  if (nextB.length !== bps.length || nextK.length !== books.length) drawMarks(path)
}
export function toggleBreakpoint(path: string, line: number) {
  const list = get().breakpoints[path] ?? []
  const next = list.some((b) => b.line === line) ? list.filter((b) => b.line !== line) : [...list, { line }].sort((a, b) => a.line - b.line)
  setBreakpoints(path, next)
}
export function setBreakpoints(path: string, list: { line: number; condition?: string }[]) {
  set((s) => {
    const breakpoints = { ...s.breakpoints, [path]: list }
    if (!list.length) delete breakpoints[path]
    return { breakpoints }
  })
  drawMarks(path)
  if (get().debug !== 'off') void api.debugBreakpoints(path, list).catch(() => null)
}
export async function editCondition(path: string, line: number) {
  const old = get().breakpoints[path]?.find((b) => b.line === line)
  const r = await ask({
    title: t('condition'), input: { value: old?.condition ?? '', hint: t('conditionHint') },
    buttons: [{ id: 'cancel', label: t('cancel') }, { id: 'ok', label: t('ok'), kind: 'primary' }]
  })
  if (r.id !== 'ok') return
  const rest = (get().breakpoints[path] ?? []).filter((b) => b.line !== line)
  setBreakpoints(path, [...rest, { line, ...(r.value.trim() ? { condition: r.value.trim() } : {}) }].sort((a, b) => a.line - b.line))
}
export function selectedWord(): string {
  const m = editor?.getModel()
  const sel = editor?.getSelection()
  if (!m || !sel) return ''
  return (sel.isEmpty() ? (m.getWordAtPosition(sel.getPosition())?.word ?? '') : m.getValueInRange(sel)).trim().replace(/;$/, '')
}
export function clearBookmarks() {
  const files = Object.keys(get().bookmarks)
  set({ bookmarks: {} })
  for (const f of files) drawMarks(f)
}
export function toggleBookmark(path: string, line: number) {
  set((s) => {
    const list = s.bookmarks[path] ?? []
    return { bookmarks: { ...s.bookmarks, [path]: list.includes(line) ? list.filter((n) => n !== line) : [...list, line].sort((a, b) => a - b) } }
  })
  drawMarks(path)
}

let debugLine: monaco.editor.IEditorDecorationsCollection | null = null
export function drawDebugLine() {
  if (!editor) return
  debugLine ??= editor.createDecorationsCollection()
  const s = get()
  const f = s.debug === 'paused' ? s.frames[s.frame] : null
  if (!f?.file || f.file !== current) return void debugLine.clear()
  const cls = s.crash ? 'line-crash' : s.frame === 0 ? 'line-current' : 'line-caller'
  debugLine.set([{ range: new monaco.Range(f.line, 1, f.line, 1), options: { isWholeLine: true, className: cls, glyphMarginClassName: s.crash ? 'mark-crash' : 'mark-current', zIndex: 10 } }])
}

/* ---- problems ---- */

const SEV = { error: monaco.MarkerSeverity.Error, warning: monaco.MarkerSeverity.Warning, note: monaco.MarkerSeverity.Info }

export function drawBuildMarkers(list: Diagnostic[]) {
  const s = get().settings
  for (const [path, m] of models) {
    monaco.editor.setModelMarkers(m, 'build', list.filter((d) => d.file === path && d.line > 0 && d.severity !== 'note').map((d) => {
      const line = Math.min(d.line, m.getLineCount())
      const word = m.getWordAtPosition({ lineNumber: line, column: Math.min(d.col, m.getLineMaxColumn(line)) })
      const help = s.examMode ? null : explain(d.message, s.lang)
      return {
        severity: SEV[d.severity], message: help ? `${help}\n\n${d.message}` : d.message, source: '',
        startLineNumber: line, startColumn: word?.startColumn ?? d.col, endLineNumber: line, endColumn: word?.endColumn ?? d.col + 1
      }
    }))
  }
}

/** The explanation in words, at the end of the line it is about. */
let inline: monaco.editor.IEditorDecorationsCollection | null = null
export function drawInline(list: Diagnostic[]) {
  const m = current ? models.get(current) : null
  inline?.clear()
  if (!m || !editor || get().settings.examMode) return
  const first = new Map<number, Diagnostic>()
  for (const d of list) if (d.file === current && d.line > 0 && d.line <= m.getLineCount() && (!first.has(d.line) || (d.severity === 'error' && first.get(d.line)!.severity !== 'error'))) first.set(d.line, d)
  inline = editor.createDecorationsCollection([...first.values()].map((d) => {
    const col = m.getLineMaxColumn(d.line)
    // The first sentence is enough here; the Problems tab has the rest.
    const text = (explain(d.message, get().settings.lang) ?? d.message).split(/(?<=[.!?])\s/)[0]
    return { range: new monaco.Range(d.line, col, d.line, col), options: { showIfCollapsed: true, after: { content: `\u2003\u2003${text}`, inlineClassName: `inline-problem ${d.severity}`, cursorStops: monaco.editor.InjectedTextCursorStops.None } } }
  }))
}

/* ---- themes ---- */

const common = (c: Record<string, string>): monaco.editor.ITokenThemeRule[] => [
  { token: 'comment', foreground: c.comment, fontStyle: 'italic' },
  { token: 'keyword', foreground: c.keyword }, { token: 'keyword.directive', foreground: c.macro }, { token: 'keyword.directive.include', foreground: c.macro },
  { token: 'string', foreground: c.string }, { token: 'string.include', foreground: c.string }, { token: 'string.escape', foreground: c.escape },
  { token: 'number', foreground: c.number }, { token: 'type', foreground: c.type }, { token: 'class', foreground: c.type }, { token: 'enum', foreground: c.type }, { token: 'typeParameter', foreground: c.type },
  { token: 'function', foreground: c.func }, { token: 'method', foreground: c.func }, { token: 'macro', foreground: c.macro }, { token: 'namespace', foreground: c.name },
  { token: 'property', foreground: c.prop }, { token: 'enumMember', foreground: c.number }, { token: 'parameter', foreground: c.param }, { token: 'variable', foreground: c.text }, { token: 'identifier', foreground: c.text },
  { token: 'delimiter', foreground: c.punct }, { token: '', foreground: c.text }
]
/** The second palette repeats the colours of Code::Blocks: blue keywords, green directives, red-pink numbers. */
const RULES = {
  'ceplus-dark': { comment: '8a8a90', keyword: '74b2f2', macro: 'd99a6c', string: '8fc98f', escape: 'e0b56a', number: 'e0b56a', type: '78c4c0', func: 'dcd29a', name: 'c8c8cc', prop: 'b9b4e6', param: 'd8c4ae', text: 'e9e9eb', punct: 'b6b6bb' },
  'ceplus-light': { comment: '6a6a70', keyword: '0b57ad', macro: '9a4a12', string: '1b6e3c', escape: '8a5a00', number: '8a5a00', type: '0f6b69', func: '6b5400', name: '4d4d52', prop: '5747a3', param: '704a1c', text: '1d1d1f', punct: '55555b' },
  'classic-dark': { comment: '9a9a9f', keyword: '7f9dff', macro: '5fc46a', string: '8fb4ff', escape: 'ffb86c', number: 'f08ae0', type: '7f9dff', func: 'e9e9eb', name: 'e9e9eb', prop: 'e9e9eb', param: 'e9e9eb', text: 'e9e9eb', punct: 'ff8a7a' },
  'classic-light': { comment: '6f6f6f', keyword: '0000a0', macro: '007a00', string: '0000ff', escape: 'b35900', number: 'c000c0', type: '0000a0', func: '000000', name: '000000', prop: '000000', param: '000000', text: '000000', punct: 'd00000' }
}
for (const [name, rules] of Object.entries(RULES)) {
  const dark = name.endsWith('dark')
  monaco.editor.defineTheme(name, {
    base: dark ? 'vs-dark' : 'vs', inherit: true, rules: common(rules),
    colors: dark ? {
      'editor.background': '#1e1e1f', 'editor.foreground': '#e9e9eb', 'editorLineNumber.foreground': '#77777d', 'editorLineNumber.activeForeground': '#d5d5d8',
      'editor.lineHighlightBackground': '#28282a', 'editor.lineHighlightBorder': '#00000000', 'editorCursor.foreground': '#ffffff', 'editor.selectionBackground': '#3b6390aa',
      'editorIndentGuide.background1': '#303033', 'editorIndentGuide.activeBackground1': '#55555a', 'editorWidget.background': '#2f2f31', 'editorWidget.border': '#4a4a4e',
      'editorSuggestWidget.selectedBackground': '#2b4a6b', 'editorHoverWidget.background': '#2f2f31', 'editorHoverWidget.border': '#4a4a4e', 'input.background': '#1e1e1f', 'focusBorder': '#3d8fe6',
      'editorError.foreground': '#ff7a69', 'editorWarning.foreground': '#e8a33d', 'scrollbarSlider.background': '#7a7a8055'
    } : {
      'editor.background': '#ffffff', 'editor.foreground': '#1d1d1f', 'editorLineNumber.foreground': '#9b9ba1', 'editorLineNumber.activeForeground': '#3a3a3d',
      'editor.lineHighlightBackground': '#f5f5f7', 'editor.lineHighlightBorder': '#00000000', 'editorCursor.foreground': '#000000', 'editor.selectionBackground': '#b9d7f8aa',
      'editorIndentGuide.background1': '#ebebee', 'editorIndentGuide.activeBackground1': '#c4c4ca', 'editorWidget.background': '#ffffff', 'editorWidget.border': '#d2d2d7',
      'editorError.foreground': '#cf3f2e', 'editorWarning.foreground': '#b97400', 'focusBorder': '#1f6fd1', 'scrollbarSlider.background': '#9b9ba155'
    }
  })
}
const themeName = () => `${get().settings.codeColors === 'classic' ? 'classic' : 'ceplus'}-${isDark() ? 'dark' : 'light'}`
const fontOf = (f: string) => `${f === 'system' ? "ui-monospace, 'SF Mono', Menlo, 'Cascadia Mono', Consolas, 'DejaVu Sans Mono'" : f === 'courier' ? "'Courier New', Courier" : "'JetBrains Mono'"}, monospace`

export const isDark = () => {
  const th = get().settings.theme
  return th === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : th === 'dark'
}

function options(): monaco.editor.IStandaloneEditorConstructionOptions {
  const s = get().settings
  const help = s.suggestions && !s.examMode
  return {
    fontFamily: fontOf(s.codeFont), lineNumbers: s.lineNumbers ? 'on' : 'off', renderWhitespace: s.showSpaces ? 'all' : 'selection',
    fontSize: s.fontSize, lineHeight: Math.round(s.fontSize * 1.6), wordWrap: s.wordWrap ? 'on' : 'off', minimap: { enabled: s.minimap },
    quickSuggestions: help ? { other: true, comments: false, strings: false } : false, suggestOnTriggerCharacters: help, parameterHints: { enabled: help },
    tabCompletion: help ? 'on' : 'off', wordBasedSuggestions: 'off', snippetSuggestions: help ? 'inline' : 'none', acceptSuggestionOnEnter: 'smart',
    hover: { enabled: s.examMode && get().debug === 'off' ? 'off' : 'on', delay: 350, above: false }, lightbulb: { enabled: (s.examMode ? 'off' : 'on') as monaco.editor.ShowLightbulbIconMode },
    renderValidationDecorations: 'on'
  }
}
export function applySettings() {
  monaco.editor.setTheme(themeName())
  editor?.updateOptions(options())
  for (const m of models.values()) m.updateOptions({ tabSize: get().settings.tabSize })
}

export function createEditor(el: HTMLElement): () => void {
  editor = monaco.editor.create(el, {
    ...options(), theme: themeName(), model: null, automaticLayout: true, glyphMargin: true, fontLigatures: false,
    folding: true, scrollBeyondLastLine: false, padding: { top: 12, bottom: 12 }, smoothScrolling: true, cursorSmoothCaretAnimation: 'off', bracketPairColorization: { enabled: true },
    guides: { bracketPairs: false, indentation: true }, autoClosingBrackets: 'languageDefined', autoIndent: 'full', formatOnType: false, contextmenu: false, mouseWheelZoom: false, fixedOverflowWidgets: true,
    lineNumbersMinChars: 3, stickyScroll: { enabled: false }, occurrencesHighlight: 'singleFile', unicodeHighlight: { ambiguousCharacters: false }, 'semanticHighlighting.enabled': true,
    renderLineHighlight: 'line', overviewRulerBorder: false, hideCursorInOverviewRuler: true, copyWithSyntaxHighlighting: true, linkedEditing: false
  })
  const ed = editor
  ed.onMouseDown((e) => {
    const T = monaco.editor.MouseTargetType
    if ((e.target.type === T.GUTTER_GLYPH_MARGIN || e.target.type === T.GUTTER_LINE_NUMBERS) && current && e.target.position && isCode(current)) {
      const line = e.target.position.lineNumber
      if (e.event.rightButton) void editCondition(current, line)
      else if (e.event.leftButton && e.target.type === T.GUTTER_GLYPH_MARGIN) toggleBreakpoint(current, line)
    }
  })
  ed.onDidChangeCursorPosition((e) => set({ cursor: { line: e.position.lineNumber, col: e.position.column } }))
  el.addEventListener('wheel', (e) => {
    if (!(isMac ? e.metaKey : e.ctrlKey) || !e.deltaY) return
    e.preventDefault()
    e.stopPropagation()
    zoom(e.deltaY < 0 ? 1 : -1)
  }, { capture: true, passive: false })
  const now = get().active
  if (now) showModel(now)
  return () => {
    ed.dispose()
    if (editor === ed) editor = null
    debugLine = null
    current = null
  }
}
let zoomTimer = 0
export function zoom(step: number) {
  const fontSize = step === 0 ? 15 : Math.min(36, Math.max(9, get().settings.fontSize + step))
  set((s) => ({ settings: { ...s.settings, fontSize } }))
  applySettings()
  clearTimeout(zoomTimer)
  zoomTimer = window.setTimeout(() => void api.setSettings({ fontSize }), 400)
}

for (const lang of ['c', 'cpp']) {
  monaco.languages.registerCompletionItemProvider(lang, {
    provideCompletionItems(model, pos) {
      const s = get().settings
      if (s.examMode || !s.suggestions) return { suggestions: [] }
      const w = model.getWordUntilPosition(pos)
      const before = model.getLineContent(pos.lineNumber).slice(0, w.startColumn - 1)
      // Whole-statement snippets make sense only at the start of a statement.
      if (!/^\s*(else\s+)?$/.test(before)) return { suggestions: [] }
      const range = new monaco.Range(pos.lineNumber, w.startColumn, pos.lineNumber, w.endColumn)
      return {
        suggestions: SNIPPETS.filter((x) => lang === 'cpp' || !['class', 'foreach', 'cout', 'cin'].includes(x.key)).map((x) => ({
          label: x.key, kind: monaco.languages.CompletionItemKind.Snippet, detail: x.note[s.lang === 'pl' ? 0 : 1], range, sortText: `0${x.key}`,
          insertText: s.braceStyle === 'sameline' ? x.body.replace(/\n(\t*)\{/g, ' {').replace(/\}\nelse/g, '} else') : x.body,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
        }))
      }
    }
  })
}

useApp.subscribe((s, p) => {
  if (s.debug !== p.debug || s.frame !== p.frame || s.frames !== p.frames || s.crash !== p.crash) {
    drawDebugLine()
    if ((s.debug === 'off') !== (p.debug === 'off')) editor?.updateOptions(options())
  }
})
