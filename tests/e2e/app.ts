import { _electron, expect, test as base, type ElectronApplication, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { MenuDef } from '../../src/shared/types'
import type { App } from '../../src/renderer/src/store'

declare global {
  interface Window { __ceplus: { state(): App; console(): string; text(): string; type(s: string): void; menus(): MenuDef[] } }
}

export class Ide {
  app!: ElectronApplication
  page!: Page
  errors: string[] = []
  constructor(public home: string, public work: string) {}

  async start(settings: object | null = {}, args: string[] = [], env: Record<string, string> = {}) {
    if (settings && !fs.existsSync(path.join(this.home, 'settings.json')))
      fs.writeFileSync(path.join(this.home, 'settings.json'), JSON.stringify({ lang: 'pl', theme: 'dark', workFolder: this.work, tourDone: true, startScreen: 'last', ...settings }))
    const packaged = process.env.CEPLUS_APP
    const sandbox = process.platform === 'linux' ? ['--no-sandbox'] : []
    this.app = await _electron.launch({
      ...(packaged ? { executablePath: packaged } : {}), args: [...sandbox, ...(packaged ? [] : ['.']), ...args],
      env: { ...process.env, CEPLUS_USER_DATA: this.home, ...env } as Record<string, string>
    })
    this.page = await this.app.firstWindow()
    this.page.on('pageerror', (e) => this.errors.push(String(e.stack)))
    this.page.on('console', (m) => m.type() === 'error' && this.errors.push(m.text()))
    await this.page.waitForFunction(() => window.__ceplus?.state().ready && window.__ceplus.state().tools)
  }
  state = <T>(f: (s: App) => T): Promise<T> => this.page.evaluate(`(${f.toString()})(window.__ceplus.state())`) as Promise<T>
  console = () => this.page.evaluate(() => window.__ceplus.console())
  text = () => this.page.evaluate(() => window.__ceplus.text())
  type = (s: string) => this.page.evaluate((x) => window.__ceplus.type(x), s)
  write(name: string, text: string | Uint8Array) {
    const f = path.join(this.work, name)
    fs.mkdirSync(path.dirname(f), { recursive: true })
    fs.writeFileSync(f, text)
    return f
  }
  readHome = (name: string) => fs.readFileSync(path.join(this.home, name), 'utf8')
  read = (name: string) => fs.readFileSync(path.join(this.work, name), 'utf8')
  open = (f: string) => this.app.evaluate(({ BrowserWindow }, p) => BrowserWindow.getAllWindows()[0].webContents.send('event', 'openPath', p), f)
  async openAndWait(f: string) {
    await this.open(f)
    await expect.poll(() => this.state((s) => s.active)).toBe(f)
  }
  hints = () => expect.poll(() => this.state((s) => s.lsp), { timeout: 30000 }).toBe('on')
  async line(n: number) {
    await this.page.keyboard.press('ControlOrMeta+g')
    await this.page.keyboard.type(String(n))
    await this.page.keyboard.press('Enter')
    await expect.poll(() => this.state((s) => s.cursor.line)).toBe(n)
    // Keys typed before the editor has the focus back would be lost.
    await expect(this.page.locator('.monaco-editor.focused')).toHaveCount(1)
    // The editor takes over the arrow keys a moment after the focus.
    await this.page.waitForTimeout(200)
  }
  /** Moves right to a column, however slow the computer is. */
  async column(n: number) {
    await expect.poll(async () => {
      const now = await this.state((s) => s.cursor.col)
      if (now < n) await this.page.keyboard.press('ArrowRight')
      return now
    }, { intervals: [20] }).toBe(n)
  }
  menu = (id: string) => this.app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0].webContents.send('event', 'command', c), id)
  /** A new file, opened and ready for typing. */
  async fresh() {
    const n = await this.state((s) => s.docs.length)
    await this.page.keyboard.press('ControlOrMeta+n')
    await expect.poll(() => this.state((s) => s.docs.length)).toBe(n + 1)
    await expect(this.page.locator('.monaco-editor.focused')).toHaveCount(1)
  }
  /** The app's own save window: gives the file a name and saves it. */
  async saveAs(name?: string) {
    await this.page.waitForSelector('[data-save=ok]:not([disabled])')
    if (name) await this.page.fill('[data-save=name]', name)
    await this.page.click('[data-save=ok]')
    await expect(this.page.locator('.save')).toHaveCount(0)
  }
  /** What the system's open and save windows would answer; links and folders are not really opened. */
  answer = (paths: string[]) => this.app.evaluate(({ dialog, shell }, list) => {
    const g = globalThis as unknown as { calls: string[] }
    g.calls ??= []
    dialog.showOpenDialog = (async () => (g.calls.push('open'), { canceled: !list.length, filePaths: list })) as never
    dialog.showSaveDialog = (async () => (g.calls.push('save'), { canceled: !list.length, filePath: list[0] })) as never
    shell.openExternal = async (u: string) => void g.calls.push(u)
    shell.showItemInFolder = (p: string) => void g.calls.push(p)
    shell.openPath = async (p: string) => (g.calls.push(p), '')
  }, paths)
  calls = () => this.app.evaluate(() => (globalThis as unknown as { calls: string[] }).calls ?? [])
  finished = () => expect.poll(this.console, { timeout: 30000 }).toMatch(/Program zakończył się z kodem/)
}

/** The code helper started by this app (looked up by its parent, so not on Windows). */
const helpers = (pid?: number) => {
  if (!pid || process.platform === 'win32') return []
  try { return execFileSync('pgrep', ['-P', String(pid), 'clangd'], { encoding: 'utf8' }).trim().split('\n').map(Number) } catch { return [] }
}
const alive = (pid: number) => { try { return process.kill(pid, 0) } catch { return false } }

export const test = base.extend<{ ide: Ide }>({
  ide: async ({}, use) => {
    const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ceplus-ud-')))
    const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'Zażółć gęślą ')))
    const ide = new Ide(home, work)
    await use(ide)
    // Not close(): that would ask about unsaved files.
    const gone = ide.app?.process().exitCode !== null ? null : ide.app.waitForEvent('close').catch(() => null)
    const left = helpers(gone ? ide.app.process().pid : undefined)
    await ide.app?.evaluate(({ app }) => app.exit(0)).catch(() => null)
    await gone
    await expect.poll(() => left.filter(alive), 'the code helper ends with the app').toEqual([])
    for (const d of [home, work]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    expect(ide.errors).toEqual([])
  }
})
export { expect }
