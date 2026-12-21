import type { SearchQuery } from './types'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function searchRegex(q: SearchQuery): RegExp {
  let src = q.regex ? q.text : escapeRe(q.text)
  if (q.wholeWord) src = `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`
  return new RegExp(src, q.matchCase ? 'gu' : 'giu')
}
