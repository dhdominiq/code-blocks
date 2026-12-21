import type { Diagnostic, Severity } from './types'

const POSITIONED = /^((?:[A-Za-z]:)?[^:\n]+):(\d+):(?:(\d+):)?\s+(fatal error|error|warning|note):\s+(.*)$/
const LINK_AT = /^(?:.*?(?:ld|ld\.exe|collect2(?:\.exe)?):\s+)?((?:[A-Za-z]:)?[^:\n]+\.(?:c|cc|cpp|cxx|h|hpp)):(\d+):\s+(undefined reference to .*|multiple definition of .*)$/i
const LINK_ANY = /(?:^|:\s*)((?:undefined reference to|multiple definition of) [`'"].*)$/
const APPLE_UNDEF = /^\s+"(.+)", referenced from:$/
const APPLE_DUP = /^duplicate symbol '(.+)' in:$/
const LD_ERROR = /^.*?\bld(?:\.exe)?: (?:error: )?(cannot find .*|cannot open output file .*|library .* not found|library '.*' not found)$/

/** A missing } is noticed only at the end of the file, so the line of its { is worth showing. */
const OPENED = /^to match this ['‘]\{/
const openedAt = (line: number) => ` (the '{' is on line ${line})`
export const withOpening = (message: string) => {
  const [first] = message.split('\n')
  const m = /:(\d+):\d+: note: to match this ['‘]\{/.exec(message)
  return m ? first + openedAt(+m[1]) : first
}

const code = (l: string) => {
  // Drops a // comment, but not the // inside a text such as "http://".
  let quote = ''
  for (let i = 0; i < l.length; i++) {
    if (quote) {
      if (l[i] === '\\') i++
      else if (l[i] === quote) quote = ''
    } else if (l[i] === '"' || l[i] === "'") quote = l[i]
    else if (l[i] === '/' && l[i + 1] === '/') return l.slice(0, i).trimEnd()
  }
  return l.trimEnd()
}

/**
 * When something is missing at the end of a line, compilers complain about the first word of the
 * next one. This moves the message to the place where the missing character belongs.
 */
export function pinpoint<T extends Diagnostic>(d: T, linesOf: (file: string) => string[]): T {
  if (d.severity !== 'error' || !d.file || !d.line || !/expected .*(['‘][;,)\]]['’]|initializer)|^expected ';'/i.test(d.message)) return d
  const lines = linesOf(d.file)
  if (lines[d.line - 1] === undefined || lines[d.line - 1].slice(0, d.col - 1).trim()) return d
  for (let n = d.line - 1; n >= 1; n--) {
    const text = code(lines[n - 1])
    if (/^\s*#/.test(text)) return d
    if (text.trim() && !/^\s*(\/\*|\*)|\*\/$/.test(text)) return { ...d, line: n, col: text.length }
  }
  return d
}

/** Turns GCC, Clang and linker text into a list of problems. */
export function parseDiagnostics(text: string): Diagnostic[] {
  const out: Diagnostic[] = []
  const seen = new Set<string>()
  const add = (file: string, line: number, col: number, severity: Severity, message: string) => {
    const key = `${file}|${line}|${col}|${message}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ file, line, col, severity, message })
  }
  for (const raw of text.split(/\r?\n/)) {
    let m = POSITIONED.exec(raw)
    if (m) {
      // GCC adds this from inside its library after a wrong << or >>; the real message comes before it.
      if (/^no type named .* in ['‘](?:struct|class) std::/.test(m[5]) && out.some((d) => d.severity === 'error')) continue
      const sev = m[4] === 'fatal error' ? 'error' : (m[4] as Severity)
      const last = out.at(-1)
      if (sev === 'note' && OPENED.test(m[5]) && last?.severity === 'error' && /^expected ['‘]\}/i.test(last.message)) last.message += openedAt(+m[2])
      add(m[1], +m[2], m[3] ? +m[3] : 1, sev, m[5])
    } else if ((m = LINK_AT.exec(raw))) {
      add(m[1], +m[2], 1, 'error', m[3])
    } else if ((m = LINK_ANY.exec(raw))) {
      add('', 0, 0, 'error', m[1])
    } else if ((m = APPLE_UNDEF.exec(raw))) {
      add('', 0, 0, 'error', `undefined reference to '${m[1].replace(/^_(?=main$)/, '')}'`)
    } else if ((m = APPLE_DUP.exec(raw))) {
      add('', 0, 0, 'error', `multiple definition of '${m[1]}'`)
    } else if ((m = LD_ERROR.exec(raw))) {
      add('', 0, 0, 'error', m[1])
    }
  }
  // After an error the compiler may skip the code that uses a variable, and then wrongly calls it unused.
  const broken = new Set(out.filter((d) => d.severity === 'error').map((d) => d.file))
  return out.filter((d) => !(d.severity === 'warning' && /\[-Wunused[\w-]*\]$|^unused variable /.test(d.message) && broken.has(d.file)))
}

/** Splits a command-line style string, honouring quotes and backslash-escaped quotes. */
export function splitArgs(s: string): string[] {
  const out: string[] = []
  let cur = ''
  let quote = ''
  let started = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '\\' && s[i + 1] === '"') {
      cur += '"'
      i++
      started = true
    } else if (quote) {
      if (c === quote) quote = ''
      else cur += c
    } else if (c === '"' || c === "'") {
      quote = c
      started = true
    } else if (/\s/.test(c)) {
      if (started) out.push(cur)
      cur = ''
      started = false
    } else {
      cur += c
      started = true
    }
  }
  if (started) out.push(cur)
  return out
}

/** Compares program output the way online judges do: trailing blanks do not matter. */
export function sameOutput(a: string, b: string): boolean {
  const norm = (s: string) =>
    s.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').trimEnd()
  return norm(a) === norm(b)
}
