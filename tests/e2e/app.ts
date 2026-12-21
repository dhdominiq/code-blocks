import { _electron, expect, test as base, type ElectronApplication, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { App } from '../../src/renderer/src/store'

declare global {
  interface Window { __blocks: { state(): App; console(): string; text(): string; type(s: string): void } }
}

export class Ide {
  app!: ElectronApplication
  page!: Page
  errors: string[] = []
  constructor(public home: string, public work: string) {}

  async start(settings: object = {}, args: string[] = []) {
    if (!fs.existsSync(path.join(this.home, 'settings.json')))
      fs.writeFileSync(path.join(this.home, 'settings.json'), JSON.stringify({ lang: 'pl', theme: 'dark', workFolder: this.work, ...settings }))
    const packaged = process.env.BLOCKS_APP
    const sandbox = process.platform === 'linux' ? ['--no-sandbox'] : []
    this.app = await _electron.launch({
      ...(packaged ? { executablePath: packaged } : {}), args: [...sandbox, ...(packaged ? [] : ['.']), ...args],
      env: { ...process.env, BLOCKS_USER_DATA: this.home } as Record<string, string>
    })
    this.page = await this.app.firstWindow()
    this.page.on('pageerror', (e) => this.errors.push(String(e.stack)))
    this.page.on('console', (m) => m.type() === 'error' && this.errors.push(m.text()))
    await this.page.waitForFunction(() => window.__blocks?.state().ready && window.__blocks.state().tools)
  }
  state = <T>(f: (s: App) => T): Promise<T> => this.page.evaluate(`(${f.toString()})(window.__blocks.state())`) as Promise<T>
  console = () => this.page.evaluate(() => window.__blocks.console())
  text = () => this.page.evaluate(() => window.__blocks.text())
  type = (s: string) => this.page.evaluate((x) => window.__blocks.type(x), s)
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
  }
  menu = (id: string) => this.app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0].webContents.send('event', 'command', c), id)
  finished = () => expect.poll(this.console, { timeout: 30000 }).toMatch(/Program zakończył się z kodem/)
}

export const test = base.extend<{ ide: Ide }>({
  ide: async ({}, use) => {
    const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'blocks-ud-')))
    const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'Zażółć gęślą ')))
    const ide = new Ide(home, work)
    await use(ide)
    await ide.app?.close().catch(() => null)
    for (const d of [home, work]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    expect(ide.errors).toEqual([])
  }
})
export { expect }
