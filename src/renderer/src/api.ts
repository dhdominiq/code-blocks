import type { Api, Events } from '../../shared/types'

type Remote = { [K in keyof Api]: (...a: Parameters<Api[K]>) => Promise<ReturnType<Api[K]>> }

export const api = new Proxy({} as Remote, {
  get: (_t, name: string) => (...args: unknown[]) =>
    window.blocks.call(name, args).catch((e: Error) => {
      // Electron wraps errors as: Error invoking remote method 'call': Error: text
      throw new Error(e.message.replace(/^Error invoking remote method '\w+': (\w*Error: )?/, ''))
    })
})

const handlers: { [K in keyof Events]?: ((d: Events[K]) => void)[] } = {}
export function on<K extends keyof Events>(event: K, fn: (d: Events[K]) => void): () => void {
  const list = ((handlers[event] as unknown[] | undefined) ??= []) as ((d: Events[K]) => void)[]
  list.push(fn)
  return () => void list.splice(list.indexOf(fn), 1)
}
window.blocks.onEvent((event, data) => {
  for (const fn of [...((handlers[event as keyof Events] ?? []) as ((d: unknown) => void)[])]) fn(data)
})

export const platform = window.blocks.platform
export const isMac = platform === 'darwin'
export const isWin = platform === 'win32'

const sep = isWin ? '\\' : '/'
export const basename = (p: string) => p.split(/[\\/]/).pop() || p
export const dirname = (p: string) => p.replace(/[\\/][^\\/]*$/, '') || sep
export const joinPath = (...p: string[]) => p.join(sep).replace(/[\\/]+/g, (m, i) => (i === 0 && m.length > 1 && isWin ? '\\\\' : sep))
/** Same file regardless of letter case on Windows. */
export const samePath = (a: string, b: string) => (isWin ? a.toLowerCase().replace(/\//g, '\\') === b.toLowerCase().replace(/\//g, '\\') : a === b)
export const validName = (n: string) => !!n.trim() && !/[\\/:*?"<>|]/.test(n) && !/^\.+$/.test(n) && !/[. ]$/.test(n)
