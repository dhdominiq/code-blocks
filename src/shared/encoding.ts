import type { Encoding } from './types'

let reverse: Map<string, number> | null = null
function table(): Map<string, number> {
  if (!reverse) {
    const all = new TextDecoder('windows-1250').decode(Uint8Array.from({ length: 256 }, (_, i) => i))
    reverse = new Map([...all].map((c, i) => [c, i]))
  }
  return reverse
}

/** Old school files are often saved in the Polish Windows code page rather than UTF-8. */
export function decode(bytes: Uint8Array): { text: string; encoding: Encoding } {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
    return { text: new TextDecoder('utf-8').decode(bytes.subarray(3)), encoding: 'utf-8-bom' }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' }
  } catch {
    return { text: new TextDecoder('windows-1250').decode(bytes), encoding: 'windows-1250' }
  }
}

/** Falls back to UTF-8 when the text has characters the old code page cannot hold. */
export function encode(text: string, encoding: Encoding): Uint8Array {
  if (encoding === 'windows-1250') {
    const t = table()
    const out = new Uint8Array(text.length)
    for (let i = 0; i < text.length; i++) {
      const b = t.get(text[i])
      if (b === undefined) return new TextEncoder().encode(text)
      out[i] = b
    }
    return out
  }
  const body = new TextEncoder().encode(text)
  if (encoding !== 'utf-8-bom') return body
  const out = new Uint8Array(body.length + 3)
  out.set([0xef, 0xbb, 0xbf])
  out.set(body, 3)
  return out
}
