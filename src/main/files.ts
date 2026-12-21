import fs from 'node:fs/promises'
import path from 'node:path'
import { decode, encode } from '../shared/encoding'
import { isCode, type DirEntry, type Encoding, type OpenedFile, type SearchHit, type SearchQuery } from '../shared/types'

const MAX_OPEN = 20 * 1024 * 1024

export async function readFile(file: string): Promise<OpenedFile> {
  const st = await fs.stat(file)
  if (!st.isFile()) throw new Error('not-a-file')
  if (st.size > MAX_OPEN) throw new Error('too-large')
  const bytes = await fs.readFile(file)
  if (bytes.subarray(0, 8000).includes(0)) throw new Error('binary')
  const { text, encoding } = decode(bytes)
  return { path: file, text, encoding, eol: /\r\n/.test(text) ? '\r\n' : '\n', mtime: st.mtimeMs }
}

/** Writes through a temporary file, so a crash or a full disk never leaves a half-written source. */
export async function writeFile(file: string, text: string, encoding: Encoding, eol: string): Promise<number> {
  const body = encode(text.replace(/\r\n|\r|\n/g, eol), encoding)
  const target = await fs.realpath(file).catch(() => file)
  const tmp = `${target}.${process.pid}.tmp`
  const mode = (await fs.stat(target).catch(() => null))?.mode
  try {
    await fs.writeFile(tmp, body, mode ? { mode } : {})
    await fs.rename(tmp, target)
  } catch {
    // Some shared school drives refuse the rename; write directly instead.
    await fs.rm(tmp, { force: true }).catch(() => null)
    await fs.writeFile(target, body)
  }
  return (await fs.stat(target)).mtimeMs
}

const HIDDEN = /^(\.|node_modules$|obj$|__pycache__$)/

export async function listDir(dir: string): Promise<DirEntry[]> {
  const items = await fs.readdir(dir, { withFileTypes: true })
  return items
    .filter((d) => !HIDDEN.test(d.name))
    .map((d) => ({ name: d.name, path: path.join(dir, d.name), dir: d.isDirectory() }))
    .sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true }))
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function searchRegex(q: SearchQuery): RegExp {
  let src = q.regex ? q.text : escapeRe(q.text)
  if (q.wholeWord) src = `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`
  return new RegExp(src, q.matchCase ? 'gu' : 'giu')
}

async function walk(dir: string, out: Set<string>, depth = 0) {
  if (depth > 8 || out.size > 3000) return
  for (const e of await listDir(dir).catch(() => [] as DirEntry[])) {
    if (e.dir) await walk(e.path, out, depth + 1)
    else if (isCode(e.name) || /\.txt$/i.test(e.name)) out.add(e.path)
  }
}

export async function search(q: SearchQuery, roots: string[], files: string[], open: Record<string, string>): Promise<SearchHit[]> {
  if (!q.text) return []
  const re = searchRegex(q)
  const all = new Set(files)
  for (const r of roots) await walk(r, all)
  const hits: SearchHit[] = []
  for (const f of all) {
    let text = open[f]
    if (text === undefined) {
      const st = await fs.stat(f).catch(() => null)
      if (!st || st.size > 2_000_000) continue
      text = decode(await fs.readFile(f)).text
    }
    const lines = text.split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      for (const m of lines[i].matchAll(re)) {
        if (!m[0]) continue
        hits.push({ file: f, line: i + 1, col: m.index + 1, length: m[0].length, text: lines[i] })
        if (hits.length >= 2000) return hits
      }
    }
  }
  return hits
}
