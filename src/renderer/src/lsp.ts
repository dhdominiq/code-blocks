import { pinpoint, withOpening } from '../../shared/diagnostics'
import { explain } from '../../shared/explain'
import { isCode, type Diagnostic } from '../../shared/types'
import { api, on } from './api'
import { allModels, applySettings, closeModel, modelOf, monaco, onModelChange, onModelClose, onModelOpen, openModel, pathOf } from './editor'
import { docOf, get, projectOf, set, type Sym } from './store'

/* A small language-server client for clangd. Types follow the LSP specification. */
/* eslint-disable @typescript-eslint/no-explicit-any */

type Pos = { line: number; character: number }
type LspRange = { start: Pos; end: Pos }

let seq = 0
let alive = false
let generation = 0
const waiting = new Map<number, { ok(v: any): void; fail(e: Error): void }>()
const versions = new Map<string, number>()
const dirty = new Set<string>()
let legend: monaco.languages.SemanticTokensLegend = { tokenTypes: [], tokenModifiers: [] }
let flushTimer = 0

const uri = (p: string) => monaco.Uri.file(p).toString()
export const fromUri = (u: string) => {
  const p = monaco.Uri.parse(u).fsPath
  // Windows drive letters may differ in case; prefer the spelling we already know.
  for (const known of allModels().keys()) if (known.toLowerCase() === p.toLowerCase() && uri(known).toLowerCase() === uri(p).toLowerCase() && /^[a-z]:/i.test(p)) return known
  return /^[a-z]:/.test(p) ? p[0].toUpperCase() + p.slice(1) : p
}
const toPos = (p: monaco.Position): Pos => ({ line: p.lineNumber - 1, character: p.column - 1 })
const toRange = (r: LspRange) => new monaco.Range(r.start.line + 1, r.start.character + 1, r.end.line + 1, r.end.character + 1)

function notify(method: string, params: unknown) {
  void api.lspSend({ jsonrpc: '2.0', method, params })
}
async function request(method: string, params: any, token?: monaco.CancellationToken): Promise<any> {
  if (!alive && method !== 'initialize') return null
  // clangd refuses questions about a file it has not been told about yet, and announcing a file
  // waits for its compiler settings.
  const path = params.textDocument && fromUri(params.textDocument.uri)
  if (path && !versions.has(path)) {
    await announce(path)
    if (!alive || token?.isCancellationRequested) return null
  }
  flush()
  const id = ++seq
  return new Promise((ok, fail) => {
    waiting.set(id, { ok, fail })
    token?.onCancellationRequested(() => {
      if (!waiting.delete(id)) return
      notify('$/cancelRequest', { id })
      ok(null)
    })
    void api.lspSend({ jsonrpc: '2.0', id, method, params })
  })
}

on('lsp', (raw) => {
  const m = raw as any
  if (m.id !== undefined && m.method) {
    void api.lspSend({ jsonrpc: '2.0', id: m.id, result: null })
  } else if (m.id !== undefined) {
    const w = waiting.get(m.id)
    waiting.delete(m.id)
    if (m.error) w?.fail(new Error(m.error.message))
    else w?.ok(m.result)
  } else if (m.method === 'textDocument/publishDiagnostics') diagnostics(m.params)
})
on('lspExit', () => {
  const crashed = alive
  alive = false
  for (const w of waiting.values()) w.ok(null)
  waiting.clear()
  set({ lsp: 'off' })
  // Restart after an unexpected end, but not endlessly.
  if (crashed && ++restarts <= 3) setTimeout(() => void startLsp(), 1500)
})
let restarts = 0

/** Code that is being typed is always "wrong", so messages wait until the typing pauses. */
const PAUSE = 700
const edited = new Map<string, number>()
const held = new Map<string, number>()
onModelChange((p) => edited.set(p, Date.now()))
function diagnostics(p: { uri: string; diagnostics: any[] }) {
  const path = fromUri(p.uri)
  clearTimeout(held.get(path))
  const left = (edited.get(path) ?? 0) + PAUSE - Date.now()
  if (left > 0 && p.diagnostics.length) held.set(path, window.setTimeout(() => diagnostics(p), left))
  // A name being chosen from the list of suggestions is not a mistake yet.
  else if (p.diagnostics.length && path === get().active && document.querySelector('.suggest-widget.visible')) held.set(path, window.setTimeout(() => diagnostics(p), 300))
  else show(path, p.diagnostics)
}
function show(path: string, found: any[]) {
  const m = modelOf(path)
  const s = get().settings
  const on = s.liveErrors && !s.examMode
  const lines = m?.getLinesContent() ?? []
  // After a syntax error clangd often calls a needed #include unused, which only misleads a beginner.
  const list = on ? found.filter((d) => d.code !== 'unused-includes').map((d) => {
    const at: Diagnostic = {
      file: path, line: d.range.start.line + 1, col: d.range.start.character + 1,
      severity: d.severity === 1 ? 'error' : d.severity === 2 ? 'warning' : 'note', message: withOpening(String(d.message)).replace(/ \(fix(es)? available\)/, '')
    }
    const to = pinpoint(at, () => lines)
    return { to, range: to === at ? rangeOf(d.range) : { startLineNumber: to.line, startColumn: to.col, endLineNumber: to.line, endColumn: to.col + 1 }, tags: d.tags }
  }) : []
  set((x) => ({ liveDiags: { ...x.liveDiags, [path]: list.map((d) => d.to).filter((d) => d.severity !== 'note') } }))
  if (!m) return
  monaco.editor.setModelMarkers(m, 'live', list.map(({ to, range, tags }) => {
    const help = explain(to.message, s.lang)
    return {
      ...range, message: help ? `${help}\n\n${to.message}` : to.message,
      severity: to.severity === 'error' ? monaco.MarkerSeverity.Error : to.severity === 'warning' ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Hint, tags
    }
  }))
}
const rangeOf = (r: LspRange) => ({ startLineNumber: r.start.line + 1, startColumn: r.start.character + 1, endLineNumber: r.end.line + 1, endColumn: r.end.character + 1 })

function didOpen(path: string) {
  const m = modelOf(path)
  if (!alive || !m || !isCode(path) || versions.has(path)) return
  versions.set(path, 1)
  notify('textDocument/didOpen', { textDocument: { uri: uri(path), languageId: m.getLanguageId(), version: 1, text: m.getValue() } })
}
function flush() {
  clearTimeout(flushTimer)
  flushTimer = 0
  for (const path of dirty) {
    const m = modelOf(path)
    const v = versions.get(path)
    if (!alive || !m || !v) continue
    versions.set(path, v + 1)
    notify('textDocument/didChange', { textDocument: { uri: uri(path), version: v + 1 }, contentChanges: [{ text: m.getValue() }] })
  }
  dirty.clear()
}
const announcing = new Map<string, Promise<void>>()
function announce(path: string): Promise<void> {
  const run = announcing.get(path) ?? sendCommands().then(() => didOpen(path)).finally(() => announcing.delete(path))
  announcing.set(path, run)
  return run
}
onModelOpen((p) => {
  if (alive && isCode(p)) void announce(p)
})
onModelChange((p) => {
  if (!versions.has(p)) return
  dirty.add(p)
  if (!flushTimer) flushTimer = window.setTimeout(() => { flush(); void refreshSymbols() }, 250)
})
onModelClose((p) => {
  dirty.delete(p)
  if (alive && versions.delete(p)) notify('textDocument/didClose', { textDocument: { uri: uri(p) } })
  set((s) => {
    const liveDiags = { ...s.liveDiags }
    delete liveDiags[p]
    return { liveDiags }
  })
})

export async function sendCommands() {
  if (!alive) return
  const s = get()
  const files = [...allModels().keys()].filter(isCode)
  const map = await api.compileCommands(files, s.projects.map((p) => p.file), s.target).catch(() => ({}))
  if (alive && Object.keys(map).length) notify('workspace/didChangeConfiguration', { settings: { compilationDatabaseChanges: map } })
}

export async function startLsp() {
  const s = get()
  const me = ++generation
  alive = false
  versions.clear()
  dirty.clear()
  for (const w of waiting.values()) w.ok(null)
  waiting.clear()
  set({ lsp: 'off', liveDiags: {} })
  if (!s.tools?.ok) return
  set({ lsp: 'starting' })
  const root = s.projects[0]?.dir ?? s.settings.workFolder
  if (!(await api.lspStart(root)) || me !== generation) return void (me === generation && set({ lsp: 'off' }))
  const init = await request('initialize', {
    processId: null, rootUri: uri(root),
    capabilities: {
      general: { positionEncodings: ['utf-16'] },
      textDocument: {
        publishDiagnostics: { relatedInformation: false, tagSupport: { valueSet: [1, 2] } },
        completion: { completionItem: { snippetSupport: true, documentationFormat: ['markdown', 'plaintext'], labelDetailsSupport: false }, contextSupport: true },
        hover: { contentFormat: ['markdown', 'plaintext'] }, signatureHelp: { signatureInformation: { parameterInformation: { labelOffsetSupport: true } } },
        documentSymbol: { hierarchicalDocumentSymbolSupport: true }, codeAction: { codeActionLiteralSupport: { codeActionKind: { valueSet: ['quickfix'] } } },
        semanticTokens: { requests: { full: true }, tokenTypes: [], tokenModifiers: [], formats: ['relative'] }, rename: { prepareSupport: true }
      },
      workspace: { workspaceEdit: { documentChanges: false } }
    }
  }).catch(() => null)
  if (!init || me !== generation) return
  const l = init.capabilities.semanticTokensProvider?.legend
  if (l) legend = l
  notify('initialized', {})
  alive = true
  await sendCommands()
  if (me !== generation) return
  for (const p of allModels().keys()) didOpen(p)
  set({ lsp: 'on' })
  registerProviders()
  void refreshSymbols()
}

export async function refreshSymbols() {
  const path = get().active
  if (!path || !isCode(path) || !alive) return set({ symbols: [] })
  const r = await request('textDocument/documentSymbol', { textDocument: { uri: uri(path) } }).catch(() => null)
  if (get().active !== path || !r) return
  const map = (x: any): Sym => ({ name: x.name, detail: x.detail ?? '', kind: x.kind, line: x.selectionRange.start.line + 1, children: (x.children ?? []).map(map) })
  set({ symbols: r.filter((x: any) => !/^using namespace /.test(x.name)).map(map) })
}

export async function formatDocument(path: string): Promise<void> {
  const m = modelOf(path)
  if (!m || !alive) return
  const v = m.getVersionId()
  const edits = await request('textDocument/formatting', { textDocument: { uri: uri(path) }, options: { tabSize: get().settings.tabSize, insertSpaces: true } }).catch(() => null)
  // Skip the result if the user kept typing in the meantime.
  if (!edits?.length || m.isDisposed() || m.getVersionId() !== v) return
  m.pushStackElement()
  m.pushEditOperations([], edits.map((e: any) => ({ range: toRange(e.range), text: e.newText })), () => null)
  m.pushStackElement()
}

const helpOn = () => !get().settings.examMode
const doc = (m: monaco.editor.ITextModel) => ({ uri: uri(pathOf(m) ?? m.uri.fsPath) })
const at = (m: monaco.editor.ITextModel, p: monaco.Position) => ({ textDocument: doc(m), position: toPos(p) })
const md = (x: any): monaco.IMarkdownString | undefined => (!x ? undefined : typeof x === 'string' ? { value: x } : { value: x.value })

/** Navigation needs the target's text in memory even when it has no tab. */
async function ensure(path: string) {
  if (modelOf(path)) return
  const f = await api.readFile(path).catch(() => null)
  if (f) openModel(path, f.text)
}
/**
 * clangd learns a project in the background, so just after opening it a rename would silently miss
 * files. This makes it read every file of the project first. Larger projects rely on its index.
 */
async function withProject<T>(m: monaco.editor.ITextModel, run: () => Promise<T>, used: (r: T) => Set<string>): Promise<T> {
  const project = projectOf(pathOf(m) ?? null)
  const files = (project?.units ?? []).map((u) => u.path).filter(isCode)
  if (!alive || files.length > 80) return run()
  const extra = files.filter((f) => !docOf(f))
  for (const f of extra) closeModel(f)
  await Promise.all(extra.map(ensure))
  await Promise.all(files.filter((f) => modelOf(f)).map((f) => request('textDocument/documentSymbol', { textDocument: { uri: uri(f) } }).catch(() => null)))
  const r = await run()
  const keep = used(r)
  for (const f of extra) if (!keep.has(f) && !docOf(f)) closeModel(f)
  return r
}
async function locations(r: any): Promise<monaco.languages.Location[]> {
  const list = (Array.isArray(r) ? r : r ? [r] : []) as any[]
  await Promise.all([...new Set(list.map((l) => fromUri(l.uri)))].slice(0, 30).map(ensure))
  return list.map((l) => ({ uri: monaco.Uri.file(fromUri(l.uri)), range: toRange(l.range) })).filter((l) => monaco.editor.getModel(l.uri))
}

const KINDS: Record<number, keyof typeof monaco.languages.CompletionItemKind> = {
  1: 'Text', 2: 'Method', 3: 'Function', 4: 'Constructor', 5: 'Field', 6: 'Variable', 7: 'Class', 8: 'Interface', 9: 'Module', 10: 'Property', 11: 'Unit', 12: 'Value',
  13: 'Enum', 14: 'Keyword', 15: 'Snippet', 16: 'Color', 17: 'File', 18: 'Reference', 19: 'Folder', 20: 'EnumMember', 21: 'Constant', 22: 'Struct', 23: 'Event', 24: 'Operator', 25: 'TypeParameter'
}

let registered = false
function registerProviders() {
  if (registered) return applySettings()
  registered = true
  const L = monaco.languages
  for (const lang of ['cpp', 'c']) {
    L.registerCompletionItemProvider(lang, {
      triggerCharacters: ['.', '>', ':', '<', '"', '/', '#'],
      async provideCompletionItems(m, p, ctx, token) {
        if (!helpOn() || !get().settings.suggestions) return { suggestions: [] }
        const before = m.getLineContent(p.lineNumber).slice(0, p.column - 1)
        if (ctx.triggerCharacter === '>' && !before.endsWith('->')) return { suggestions: [] }
        if (ctx.triggerCharacter === ':' && !before.endsWith('::')) return { suggestions: [] }
        if (ctx.triggerCharacter && '<"/'.includes(ctx.triggerCharacter) && !/^\s*#\s*include/.test(before)) return { suggestions: [] }
        const r = await request('textDocument/completion', { ...at(m, p), context: { triggerKind: ctx.triggerCharacter ? 2 : 1, triggerCharacter: ctx.triggerCharacter } }, token).catch(() => null)
        if (!r) return { suggestions: [] }
        const w = m.getWordUntilPosition(p)
        const fallback = new monaco.Range(p.lineNumber, w.startColumn, p.lineNumber, p.column)
        return {
          incomplete: r.isIncomplete,
          suggestions: r.items.filter((i: any) => !/^\s*[•]?\s*_/.test(i.filterText ?? i.label)).map((i: any) => ({
            label: i.label.trim().replace(/^•/, ''), kind: L.CompletionItemKind[KINDS[i.kind] ?? 'Text'], detail: i.detail, documentation: md(i.documentation),
            insertText: i.textEdit?.newText ?? i.insertText ?? i.label, filterText: i.filterText, sortText: `1${i.sortText ?? ''}`,
            insertTextRules: i.insertTextFormat === 2 ? L.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
            range: i.textEdit ? toRange(i.textEdit.range) : fallback,
            additionalTextEdits: i.additionalTextEdits?.map((e: any) => ({ range: toRange(e.range), text: e.newText }))
          }))
        }
      }
    })
    L.registerHoverProvider(lang, {
      async provideHover(m, p, token) {
        const s = get()
        const w = m.getWordAtPosition(p)
        if (s.debug === 'paused' && w) {
          // Include the "a.b." or "a->b." part in front of the word.
          const head = /(?:[A-Za-z_]\w*(?:\[\w+\])?(?:\.|->))*$/.exec(m.getLineContent(p.lineNumber).slice(0, w.startColumn - 1))?.[0] ?? ''
          const v = await api.debugEvaluate(head + w.word, s.frames[s.frame]?.id ?? 0).catch(() => null)
          if (v?.value) return { contents: [{ value: `\`\`\`cpp\n${head}${w.word} = ${v.value}\n\`\`\`` }] }
        }
        if (!helpOn()) return null
        const r = await request('textDocument/hover', at(m, p), token).catch(() => null)
        return r?.contents ? { contents: [md(r.contents)!], range: r.range && toRange(r.range) } : null
      }
    })
    L.registerSignatureHelpProvider(lang, {
      signatureHelpTriggerCharacters: ['(', ','], signatureHelpRetriggerCharacters: [')'],
      async provideSignatureHelp(m, p, token) {
        if (!helpOn()) return null
        const r = await request('textDocument/signatureHelp', at(m, p), token).catch(() => null)
        if (!r?.signatures?.length) return null
        return { value: { ...r, activeParameter: r.activeParameter ?? 0, activeSignature: r.activeSignature ?? 0, signatures: r.signatures.map((x: any) => ({ ...x, documentation: md(x.documentation) })) }, dispose() {} }
      }
    })
    L.registerDefinitionProvider(lang, { provideDefinition: async (m, p, token) => locations(await request('textDocument/definition', at(m, p), token).catch(() => null)) })
    L.registerReferenceProvider(lang, { provideReferences: (m, p, c, token) => withProject(
      m, async () => locations(await request('textDocument/references', { ...at(m, p), context: c }, token).catch(() => null)),
      (r) => new Set(r.map((l) => fromUri(l.uri.toString())))
    ) })
    L.registerDocumentHighlightProvider(lang, {
      provideDocumentHighlights: async (m, p, token) => ((await request('textDocument/documentHighlight', at(m, p), token).catch(() => null)) ?? []).map((h: any) => ({ range: toRange(h.range), kind: (h.kind ?? 1) - 1 }))
    })
    L.registerRenameProvider(lang, {
      async provideRenameEdits(m, p, newName, token) {
        let r: any
        try {
          r = await withProject(m, () => request('textDocument/rename', { ...at(m, p), newName }, token), (x) => new Set(Object.keys(x?.changes ?? {}).map(fromUri)))
        } catch (e) {
          return { edits: [], rejectReason: (e as Error).message }
        }
        const edits: monaco.languages.IWorkspaceTextEdit[] = []
        for (const [u, list] of Object.entries((r?.changes ?? {}) as Record<string, any[]>)) {
          const path = fromUri(u)
          await ensure(path)
          for (const e of list) edits.push({ resource: monaco.Uri.file(path), versionId: undefined, textEdit: { range: toRange(e.range), text: e.newText } })
        }
        return { edits }
      }
    })
    L.registerDocumentFormattingEditProvider(lang, {
      provideDocumentFormattingEdits: async (m, o) => ((await request('textDocument/formatting', { textDocument: doc(m), options: o }).catch(() => null)) ?? []).map((e: any) => ({ range: toRange(e.range), text: e.newText }))
    })
    L.registerCodeActionProvider(lang, {
      async provideCodeActions(m, range, ctx, token) {
        if (!helpOn()) return { actions: [], dispose() {} }
        const r = await request('textDocument/codeAction', {
          textDocument: doc(m), range: { start: toPos(range.getStartPosition()), end: toPos(range.getEndPosition()) }, context: { diagnostics: [], only: ['quickfix'] }
        }, token).catch(() => null)
        const actions = ((r ?? []) as any[]).filter((a) => a.edit?.changes).map((a): monaco.languages.CodeAction => ({
          title: a.title, kind: a.kind, isPreferred: true, diagnostics: ctx.markers,
          edit: { edits: Object.entries(a.edit.changes as Record<string, any[]>).flatMap(([u, l]) => l.map((e) => ({ resource: monaco.Uri.file(fromUri(u)), versionId: undefined, textEdit: { range: toRange(e.range), text: e.newText } }))) }
        }))
        return { actions, dispose() {} }
      }
    })
    L.registerDocumentSemanticTokensProvider(lang, {
      getLegend: () => legend,
      async provideDocumentSemanticTokens(m, _last, token) {
        const r = await request('textDocument/semanticTokens/full', { textDocument: doc(m) }, token).catch(() => null)
        return r ? { data: new Uint32Array(r.data) } : null
      },
      releaseDocumentSemanticTokens() {}
    })
  }
  applySettings()
}
