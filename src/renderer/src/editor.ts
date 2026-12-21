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
monaco.editor.defineTheme('ceplus-dark', {
  base: 'vs-dark', inherit: true,
  rules: common({ comment: '7a839c', keyword: '7fb0ff', macro: 'f0928e', string: '8fd6a5', escape: 'f5c869', number: 'f5c869', type: 'f5c869', func: 'a9d3ff', name: 'b9c2d8', prop: 'd5c4f7', param: 'e6d3b8', text: 'dfe4f0', punct: 'a5aec4' }),
  colors: {
    'editor.background': '#1a1d26', 'editor.foreground': '#dfe4f0', 'editorLineNumber.foreground': '#5d6680', 'editorLineNumber.activeForeground': '#c9d0e2',
    'editor.lineHighlightBackground': '#222633', 'editor.lineHighlightBorder': '#00000000', 'editorCursor.foreground': '#7fb0ff', 'editor.selectionBackground': '#33508a88',
    'editorIndentGuide.background1': '#272c3a', 'editorIndentGuide.activeBackground1': '#3d4560', 'editorWidget.background': '#222633', 'editorWidget.border': '#343b4f',
    'editorSuggestWidget.selectedBackground': '#33508a', 'editorHoverWidget.background': '#222633', 'editorHoverWidget.border': '#343b4f', 'input.background': '#15171e', 'focusBorder': '#4c8dff',
    'editorError.foreground': '#ff7b76', 'editorWarning.foreground': '#f5b83d', 'scrollbarSlider.background': '#4a536b55', 'menu.background': '#222633', 'menu.foreground': '#dfe4f0', 'menu.selectionBackground': '#33508a'
  }
})
monaco.editor.defineTheme('ceplus-light', {
  base: 'vs', inherit: true,
  rules: common({ comment: '6b7387', keyword: '1f5fd0', macro: 'b83a34', string: '1b7a45', escape: '94630a', number: '94630a', type: '8a5a00', func: '0f4f9e', name: '4b5469', prop: '6741b5', param: '7a4b12', text: '1d2230', punct: '586178' }),
  colors: {
    'editor.background': '#ffffff', 'editor.foreground': '#1d2230', 'editorLineNumber.foreground': '#9aa2b6', 'editorLineNumber.activeForeground': '#3b4356',
    'editor.lineHighlightBackground': '#f4f6fb', 'editor.lineHighlightBorder': '#00000000', 'editorCursor.foreground': '#1f5fd0', 'editor.selectionBackground': '#bcd3ff99',
    'editorIndentGuide.background1': '#e9ecf3', 'editorIndentGuide.activeBackground1': '#c3cadb', 'editorWidget.background': '#ffffff', 'editorWidget.border': '#d5dae6',
    'editorError.foreground': '#d0332d', 'editorWarning.foreground': '#b87a00', 'focusBorder': '#1f5fd0', 'scrollbarSlider.background': '#9aa2b655'
  }
})

export const isDark = () => {
  const th = get().settings.theme
  return th === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : th === 'dark'
}

function options(): monaco.editor.IStandaloneEditorConstructionOptions {
  const s = get().settings
  const help = s.suggestions && !s.examMode
  return {
    fontSize: s.fontSize, lineHeight: Math.round(s.fontSize * 1.6), wordWrap: s.wordWrap ? 'on' : 'off', minimap: { enabled: s.minimap },
    quickSuggestions: help ? { other: true, comments: false, strings: false } : false, suggestOnTriggerCharacters: help, parameterHints: { enabled: help },
    tabCompletion: help ? 'on' : 'off', wordBasedSuggestions: 'off', snippetSuggestions: help ? 'inline' : 'none', acceptSuggestionOnEnter: 'smart',
    hover: { enabled: s.examMode && get().debug === 'off' ? 'off' : 'on', delay: 350, above: false }, lightbulb: { enabled: (s.examMode ? 'off' : 'on') as monaco.editor.ShowLightbulbIconMode },
    renderValidationDecorations: 'on'
  }
}
export function applySettings() {
  monaco.editor.setTheme(isDark() ? 'ceplus-dark' : 'ceplus-light')
  editor?.updateOptions(options())
  for (const m of models.values()) m.updateOptions({ tabSize: get().settings.tabSize })
}

export function createEditor(el: HTMLElement): () => void {
  editor = monaco.editor.create(el, {
    ...options(), theme: isDark() ? 'ceplus-dark' : 'ceplus-light', model: null, automaticLayout: true, glyphMargin: true, fontFamily: "'JetBrains Mono', monospace", fontLigatures: false,
    folding: true, scrollBeyondLastLine: false, padding: { top: 12, bottom: 12 }, smoothScrolling: true, cursorSmoothCaretAnimation: 'off', bracketPairColorization: { enabled: true },
    guides: { bracketPairs: false, indentation: true }, autoClosingBrackets: 'languageDefined', autoIndent: 'full', formatOnType: false, contextmenu: false, mouseWheelZoom: false, fixedOverflowWidgets: true,
    lineNumbersMinChars: 3, stickyScroll: { enabled: false }, occurrencesHighlight: 'singleFile', unicodeHighlight: { ambiguousCharacters: false }, 'semanticHighlighting.enabled': true,
    renderLineHighlight: 'line', overviewRulerBorder: false, copyWithSyntaxHighlighting: true, linkedEditing: false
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
