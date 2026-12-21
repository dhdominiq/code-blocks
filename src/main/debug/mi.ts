import { decode } from '../../shared/encoding'

export type MiValue = string | MiValue[] | { [k: string]: MiValue }
export interface MiRecord {
  token: number | null
  /** ^ result, * exec, = notify, + status, ~ console, @ target, & log */
  kind: string
  cls: string
  data: { [k: string]: MiValue }
  text: string
}

/**
 * Parses one line of the GDB machine interface. Returns null for lines that are not MI.
 * The line must be read as latin1, one character per byte: GDB escapes some bytes of a UTF-8
 * letter and sends others raw, so text can be decoded only after both are put back together.
 */
export function parseMi(line: string): MiRecord | null {
  let i = 0
  const cstring = (): string => {
    i++
    const bytes: number[] = []
    while (i < line.length && line[i] !== '"') {
      if (line[i] === '\\') {
        i++
        const oct = /^[0-7]{3}/.exec(line.slice(i, i + 3))
        if (oct) {
          bytes.push(parseInt(oct[0], 8))
          i += 3
        } else {
          const map: Record<string, string> = { n: '\n', t: '\t', r: '\r', e: '\x1b', a: '\x07', b: '\b', f: '\f', v: '\v' }
          bytes.push((map[line[i]] ?? line[i]).charCodeAt(0))
          i++
        }
      } else {
        bytes.push(line.charCodeAt(i))
        i++
      }
    }
    i++
    return decode(Uint8Array.from(bytes)).text
  }
  const value = (): MiValue => {
    if (line[i] === '"') return cstring()
    if (line[i] === '{') return tuple('}')
    if (line[i] === '[') {
      const isPairs = /^\[[A-Za-z_][\w-]*=/.test(line.slice(i, i + 60))
      i++
      const list: MiValue[] = []
      while (i < line.length && line[i] !== ']') {
        if (isPairs) {
          name()
          i++
        }
        list.push(value())
        if (line[i] === ',') i++
        else if (line[i] !== ']') break
      }
      i++
      return list
    }
    i = line.length
    return ''
  }
  const name = (): string => {
    const m = /^[^=,}\]]+/.exec(line.slice(i))
    i += m ? m[0].length : 1
    return m ? m[0] : ''
  }
  const pairs = (end: string) => {
    const o: { [k: string]: MiValue } = {}
    while (i < line.length && line[i] !== end) {
      const k = name()
      if (line[i] !== '=') break
      i++
      const v = value()
      // GDB repeats keys in some tuples (for example several "thread-id"); keep the first.
      if (!(k in o)) o[k] = v
      if (line[i] === ',') i++
    }
    return o
  }
  const tuple = (end: string) => {
    i++
    const o = pairs(end)
    i++
    return o
  }

  const m = /^(\d+)?([\^*=+~@&])/.exec(line)
  if (!m) return null
  i = m[0].length
  const token = m[1] ? +m[1] : null
  const kind = m[2]
  if ('~@&'.includes(kind)) return line[i] === '"' ? { token, kind, cls: '', data: {}, text: cstring() } : null
  const cls = /^[\w-]+/.exec(line.slice(i))?.[0] ?? ''
  i += cls.length
  if (line[i] === ',') i++
  return { token, kind, cls, data: pairs('\0'), text: '' }
}

export const miQuote = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
