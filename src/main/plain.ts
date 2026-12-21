import { createHash, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

/*
 * On Windows the GNU assembler, linker and debugger can open only files whose names fit the
 * system's old code page: "Zażółć" works on a Polish system and fails on an English one. So they
 * never get to see such names. A folder is reached through a temporary junction (a link that needs
 * no special rights) with a plain name, and a file gets a plain name for the moment.
 */

const win = process.platform === 'win32'
/** The variable lets the same code be tested on the other systems. */
const needed = () => win || !!process.env.CEPLUS_PLAIN_PATHS
const isPlain = (s: string) => /^[\x20-\x7e]*$/.test(s)
const hash = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 10)

/** Object files are ours alone, so they simply never get a troublesome name. */
export const plainName = (rel: string) => (needed() ? rel.split('/').map((x) => (isPlain(x) ? x : `_${hash(x)}${/\.\w+$/.exec(x)?.[0] ?? ''}`)).join('/') : rel)

/** A folder with a plain name. Not the temp folder: cleaning programs could follow links from there. */
async function base(): Promise<string> {
  const local = process.env.LOCALAPPDATA
  const dir = !win ? path.join(os.tmpdir(), 'ceplus-links')
    : local && isPlain(local) ? path.join(local, 'CePlus-links')
    : path.join(process.env.ProgramData ?? 'C:\\ProgramData', `CePlus-links-${hash(os.homedir())}`)
  await fs.mkdir(dir, { recursive: true })
  return dir
}

export class PlainPaths {
  private links = new Map<string, Promise<string>>()
  private files: string[] = []
  private names: [string, string][] = []

  /** The same folder under a plain path. The folder must exist. */
  dir(real: string): Promise<string> {
    if (!needed() || isPlain(real)) return Promise.resolve(real)
    let link = this.links.get(real)
    if (!link) {
      link = (async () => {
        const at = path.join(await base(), randomBytes(5).toString('hex'))
        await fs.symlink(real, at, 'junction')
        this.names.push([at, real])
        return at
      })()
      this.links.set(real, link)
    }
    return link
  }

  /** A plain path for an existing file, or for one in a plainly named place. */
  async file(real: string): Promise<string> {
    if (!needed() || isPlain(real)) return real
    const name = path.basename(real)
    if (isPlain(name)) return path.join(await this.dir(path.dirname(real)), name)
    if (!existsSync(real)) return real
    const at = path.join(await base(), `${randomBytes(5).toString('hex')}${path.extname(name)}`)
    await fs.link(real, at).catch(() => fs.copyFile(real, at))
    this.files.push(at)
    this.names.push([at, real])
    return at
  }

  /** Where a tool should write a file, and the step that then gives the file its real name. */
  async output(real: string): Promise<{ path: string; finish(): Promise<void> }> {
    const name = path.basename(real)
    if (!needed() || isPlain(real)) return { path: real, finish: async () => {} }
    const dir = await this.dir(path.dirname(real))
    if (isPlain(name)) return { path: path.join(dir, name), finish: async () => {} }
    const plain = `_${hash(name)}${path.extname(name)}`
    this.names.push([path.join(dir, plain), real])
    return { path: path.join(dir, plain), finish: () => fs.rename(path.join(path.dirname(real), plain), real) }
  }

  /** Command-line arguments with every absolute path made plain. */
  args(list: string[]): Promise<string[]> {
    return Promise.all(list.map(async (a) => {
      if (!needed() || isPlain(a)) return a
      const flag = /^-L/.exec(a)?.[0] ?? ''
      const p = a.slice(flag.length)
      if (!path.isAbsolute(p) || !existsSync(p)) return a
      return flag + (flag ? await this.dir(p) : await this.file(p))
    }))
  }

  /** A compiler and its environment. GCC would otherwise look up the real folder behind the link. */
  async tool(file: string, env: NodeJS.ProcessEnv): Promise<{ file: string; extra: string[]; env: NodeJS.ProcessEnv }> {
    if (!needed()) return { file, extra: [], env }
    // The tools find their other parts next to `bin`, so the link must lead to the folder above it.
    const bin = path.dirname(file)
    const plain = isPlain(file) || path.basename(bin).toLowerCase() !== 'bin' ? await this.file(file)
      : path.join(await this.dir(path.dirname(bin)), path.basename(bin), path.basename(file))
    const temp = os.tmpdir()
    if (isPlain(temp)) return { file: plain, extra: plain === file ? [] : ['-no-canonical-prefixes'], env }
    const t = await this.dir(temp)
    return { file: plain, extra: plain === file ? [] : ['-no-canonical-prefixes'], env: { ...env, TMP: t, TEMP: t, TMPDIR: t } }
  }

  /** Puts the real names back into a tool's messages. */
  restore(text: string): string {
    // Files before the folders they are in.
    for (const [plain, real] of [...this.names].sort((a, b) => b[0].length - a[0].length))
      text = text.replaceAll(plain, () => real).replaceAll(plain.replace(/\\/g, '/'), () => real)
    return text
  }

  async close() {
    const links = await Promise.all([...this.links.values()].map((l) => l.catch(() => '')))
    // Only ever removes the link itself, never what it leads to.
    for (const l of [...links, ...this.files]) if (l) await fs.unlink(l).catch(() => fs.rmdir(l).catch(() => null))
    this.links.clear()
    this.files = []
  }
}
