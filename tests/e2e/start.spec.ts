import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { expect, test } from './app'

const shot = (ide: { page: import('@playwright/test').Page }, name: string) => process.env.CEPLUS_SHOTS && ide.page.screenshot({ path: `${process.env.CEPLUS_SHOTS}/${name}.png` })

test('the start window asks what to work on; Continue brings the last files back', async ({ ide }) => {
  const f = ide.write('ostatni.cpp', 'int main() { return 3; }\n')
  fs.writeFileSync(path.join(ide.home, 'session.json'), JSON.stringify({ files: [f], active: f, recent: [f] }))
  await ide.start({ startScreen: 'ask' })
  const box = ide.page.locator('.launcher')
  await expect(box).toContainText('Nad czym chcesz pracować?')
  expect(await ide.state((s) => s.docs.length)).toBe(0)
  await shot(ide, 'start')
  // Closing the program now must not forget the last work.
  await ide.app.close()
  await ide.start()
  await ide.page.click('[data-start=continue]')
  await expect(ide.page.locator('.launcher')).toHaveCount(0)
  await expect.poll(() => ide.state((s) => s.active)).toBe(f)
})

test('from the start window: a project, a file from the disk, a file from Finder, and never again', async ({ ide }) => {
  await ide.start({ startScreen: 'ask' })
  const { page } = ide
  const box = page.locator('.launcher')
  await ide.answer([])
  await page.click('[data-start=open]')
  await expect.poll(ide.calls).toContain('open')
  await expect(box).toBeVisible()
  const f = ide.write('z dysku.cpp', 'int main() {}\n')
  await ide.answer([f])
  await page.click('[data-start=open]')
  await expect(box).toHaveCount(0)
  await expect.poll(() => ide.state((s) => s.active)).toBe(f)
  await ide.menu('file.start')
  const g = ide.write('klik.cpp', 'int main() {}\n')
  await ide.openAndWait(g)
  await expect(box).toHaveCount(0)
  await ide.menu('file.start')
  await page.click('[data-start=project]')
  await page.locator('.form input').first().fill('Gra')
  await expect(page.locator('.modal')).toContainText(path.join('Gra', 'Gra.cbp'))
  await page.getByRole('button', { name: 'Utwórz' }).click()
  await expect.poll(() => ide.state((s) => s.projects[0]?.title)).toBe('Gra')
  await ide.menu('file.start')
  await page.locator('label', { has: page.locator('[data-setting=startScreen]') }).click()
  await expect.poll(() => ide.state((s) => s.settings.startScreen)).toBe('last')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(700)
  await ide.app.close()
  await ide.start()
  await expect(ide.page.locator('.launcher')).toHaveCount(0)
  expect(await ide.state((s) => [s.projects.length, s.docs.length > 1])).toEqual([1, true])
})

test('a new file gets its name with Ctrl+S, as .cpp, and is never lost before that', async ({ ide }) => {
  await ide.start()
  const { page } = ide
  await ide.fresh()
  await expect(page.locator('.tab')).toContainText('Bez nazwy 1')
  await ide.type('int liczba = 1;\n')
  expect(fs.readdirSync(ide.work)).toEqual([])
  // Auto-save does not decide about the name.
  await page.waitForTimeout(1500)
  expect(await ide.state((s) => s.docs[0].draft && s.docs[0].dirty)).toBe(true)
  await page.keyboard.press('ControlOrMeta+s')
  await expect(page.locator('[data-save=name]')).toHaveValue('program1')
  await shot(ide, 'save')
  await page.keyboard.press('Escape')
  expect(await ide.state((s) => s.docs[0].draft)).toBe(true)
  await page.keyboard.press('ControlOrMeta+s')
  await page.locator('[data-save=name]').press('ControlOrMeta+a')
  await page.keyboard.type('kalkulator')
  await page.keyboard.press('Enter')
  await expect(page).toHaveTitle('kalkulator.cpp · CePlus')
  expect(ide.read('kalkulator.cpp')).toContain('int liczba = 1;')
  await expect(page.locator('.status')).toContainText('Zapisano kalkulator.cpp')
  // From now on the same shortcut saves without asking.
  await ide.type('// drugi raz\n')
  await page.keyboard.press('ControlOrMeta+s')
  await expect.poll(() => ide.read('kalkulator.cpp')).toContain('// drugi raz')
  await expect(page.locator('.save')).toHaveCount(0)
  // A name in use is pointed out; a wrong one cannot be used.
  await ide.fresh()
  await ide.type('int x;\n')
  await page.keyboard.press('ControlOrMeta+s')
  await page.fill('[data-save=name]', 'kalkulator.cpp')
  await expect(page.locator('.save')).toContainText('Zapis go zastąpi')
  await page.fill('[data-save=name]', 'a/b')
  await expect(page.locator('[data-save=ok]')).toBeDisabled()
  await page.fill('[data-save=name]', 'naglowek')
  await page.selectOption('[data-save=type]', 'h')
  await page.click('[data-save=ok]')
  await expect.poll(() => fs.existsSync(path.join(ide.work, 'naglowek.h'))).toBe(true)
  // An untouched new file closes without questions, a changed one asks.
  await ide.fresh()
  await expect.poll(() => ide.state((s) => s.docs.length)).toBe(3)
  await page.keyboard.press('ControlOrMeta+w')
  await expect.poll(() => ide.state((s) => s.docs.length)).toBe(2)
  await ide.fresh()
  await ide.type('int y;\n')
  await page.keyboard.press('ControlOrMeta+w')
  await expect(page.getByRole('dialog')).toContainText('Zapisać zmiany')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1500)
})

test('unsaved new files come back after a crash', async ({ ide }) => {
  await ide.start()
  await ide.fresh()
  await ide.type('// bardzo wazne\n')
  await ide.page.waitForTimeout(2500)
  const gone = ide.app.waitForEvent('close')
  await ide.app.evaluate(({ app }) => app.exit(1)).catch(() => null)
  await gone
  await ide.start()
  await expect.poll(ide.text).toContain('// bardzo wazne')
  expect(await ide.state((s) => [s.docs[0].draft, s.docs[0].dirty])).toEqual([true, true])
})

test('a new file joins the open project, but a second program does not', async ({ ide }) => {
  await ide.start()
  const { page } = ide
  await ide.menu('file.new')
  await page.click('[data-new=project]')
  await page.locator('.form input').first().fill('Gra')
  await page.getByRole('button', { name: 'Utwórz' }).click()
  await expect.poll(() => ide.state((s) => s.projects[0]?.units.length)).toBe(1)
  await ide.fresh()
  await page.keyboard.press('ControlOrMeta+s')
  await expect(page.locator('[data-save=join]')).not.toBeChecked()
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+a')
  await ide.type('int plus(int a, int b) { return a + b; }\n')
  await page.keyboard.press('ControlOrMeta+s')
  await expect(page.locator('[data-save=join]')).toBeChecked()
  await ide.saveAs('plus')
  await expect.poll(() => ide.state((s) => s.projects[0].units.length)).toBe(2)
  expect(ide.read('Gra/Gra.cbp')).toContain('plus.cpp')
  // Both files as one workspace, opened again later.
  await ide.answer([path.join(ide.work, 'Szkola.workspace')])
  await ide.menu('project.workspace')
  await expect.poll(() => fs.existsSync(path.join(ide.work, 'Szkola.workspace')) && ide.read('Szkola.workspace')).toContain('Gra/Gra.cbp')
  await ide.menu('project.close')
  await expect.poll(() => ide.state((s) => s.projects.length)).toBe(0)
  await ide.open(path.join(ide.work, 'Szkola.workspace'))
  await expect.poll(() => ide.state((s) => s.projects[0]?.title)).toBe('Gra')
})

test('printing makes a page with the program', async ({ ide }) => {
  const pdf = path.join(ide.home, 'wydruk.pdf')
  await ide.start({}, [], { CEPLUS_PRINT_TO: pdf })
  await ide.openAndWait(ide.write('druk.cpp', 'int main() {}\n'))
  await ide.page.keyboard.press('ControlOrMeta+p')
  await expect.poll(() => fs.existsSync(pdf) && fs.readFileSync(pdf).subarray(0, 4).toString()).toBe('%PDF')
})

test('going back, to a file and to a function; encoding and line ends from the status bar', async ({ ide }) => {
  await ide.start()
  const { page } = ide
  const [a, b] = [ide.write('jeden.cpp', 'int suma(int a)\n{\n    return a;\n}\n\nint main()\n{\n    return suma(0);\n}\n'), ide.write('dwa.cpp', '// ż\nint main() {}\n')]
  await ide.openAndWait(b)
  await ide.openAndWait(a)
  await ide.hints()
  await expect.poll(() => ide.state((s) => s.symbols.length), { timeout: 20000 }).toBe(2)
  await page.keyboard.press('ControlOrMeta+Shift+g')
  await page.keyboard.type('main')
  await page.keyboard.press('Enter')
  await expect.poll(() => ide.state((s) => s.cursor.line)).toBe(6)
  await page.keyboard.press('Alt+g')
  await page.keyboard.type('dwa')
  await page.keyboard.press('Enter')
  await expect.poll(() => ide.state((s) => s.active)).toBe(b)
  await expect.poll(() => ide.state((s) => s.cursor.line)).toBe(1)
  await ide.menu('search.back')
  await expect.poll(() => ide.state((s) => s.active)).toBe(a)
  await ide.menu('search.forward')
  await expect.poll(() => ide.state((s) => s.active)).toBe(b)
  await page.click('[data-status=eol]')
  await page.getByRole('menuitem', { name: 'Windows (CRLF)' }).click()
  await expect.poll(() => ide.read('dwa.cpp')).toBe('// ż\r\nint main() {}\r\n')
  await page.click('[data-status=encoding]')
  await page.getByRole('menuitem', { name: 'Windows-1250' }).click()
  await expect.poll(() => fs.readFileSync(b)[3]).toBe(0xbf)
})

test('the chosen folder is where the work is saved, also after the next start', async ({ ide }) => {
  const dir = path.join(ide.work, 'Moje programy')
  fs.mkdirSync(path.join(dir, 'Lekcja 1'), { recursive: true })
  await ide.start({ startScreen: 'ask' })
  const { page } = ide
  await ide.answer([dir])
  await page.click('[data-start=folder]')
  await expect(page.locator('.launcher')).toHaveCount(0)
  await expect(page.locator('.side')).toContainText('Folder: Moje programy')
  await ide.fresh()
  await page.keyboard.press('ControlOrMeta+s')
  await expect(page.locator('[data-save=dir]')).toHaveValue(dir)
  await ide.saveAs('pierwszy')
  // The window closes first, the file is written a moment later.
  await expect.poll(() => fs.existsSync(path.join(dir, 'pierwszy.cpp'))).toBe(true)
  // A file from a folder inside does not move the work elsewhere.
  await ide.openAndWait(ide.write(path.join('Moje programy', 'Lekcja 1', 'a.cpp'), 'int main() {}\n'))
  expect(await ide.state((s) => s.folder)).toBe(dir)
  await page.waitForTimeout(700)
  await ide.app.close()
  await ide.start()
  expect(await ide.state((s) => s.folder)).toBe(dir)
  await expect(ide.page.locator('.launcher-list')).toContainText('Moje programy')
})

test('an empty folder opens with a program ready for typing', async ({ ide }) => {
  const dir = path.join(ide.work, 'Pusty')
  fs.mkdirSync(dir)
  await ide.start({ startScreen: 'ask' })
  await ide.answer([dir])
  await ide.page.click('[data-start=folder]')
  await expect.poll(() => ide.state((s) => s.docs.length)).toBe(1)
  expect(fs.readdirSync(dir)).toEqual([])
})

test('a newer version is announced once and stays in the status bar; the same or an unknown one is not', async ({ ide }) => {
  let newest = '99.10.0'
  // Like GitHub: the "latest" address leads to the page of the newest version.
  const server = http.createServer((q, r) => (q.url === '/latest' ? r.writeHead(302, { location: `/tag/v${newest}` }) : r.writeHead(404)).end())
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const env = { CEPLUS_UPDATES: `http://127.0.0.1:${(server.address() as import('node:net').AddressInfo).port}/latest` }
  const button = () => ide.page.locator('.status .update')
  try {
    await ide.start({}, [], env)
    await ide.answer([])
    await expect(ide.page.locator('.toast')).toContainText('Jest nowa wersja: CePlus 99.10.0')
    await ide.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(820, 540))
    await expect.poll(() => ide.page.evaluate(() => innerWidth)).toBe(820)
    await ide.openAndWait(ide.write('a.cpp', 'int main() {}\n'))
    expect(await ide.page.locator('.status').evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
    await shot(ide, 'update')
    // A packaged Mac program would install the update, which this server does not have; other test copies cannot replace themselves.
    const replaces = process.platform === 'darwin' && !!process.env.CEPLUS_APP
    for (const press of [() => ide.page.click('.toast button:not(.x)'), () => button().click()]) {
      const n = (await ide.calls()).length
      await press()
      if (replaces) {
        await expect(ide.page.locator('.toast.error')).toContainText('Obecna działa dalej')
        await ide.page.click('.toast.error button:not(.x)')
      }
      await expect.poll(async () => (await ide.calls()).slice(n)).toEqual(['https://ceplus.dominikpala.com/#download'])
      await expect(button()).toBeEnabled()
    }
    await ide.app.close()

    await ide.start({}, [], env)
    await expect(button()).toHaveText('Zainstaluj wersję 99.10.0')
    await expect(ide.page.locator('.toast')).toHaveCount(0)
    await ide.app.close()

    newest = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
    await ide.start({}, [], env)
    await ide.page.waitForTimeout(1500)
    await expect(button()).toHaveCount(0)
  } finally {
    server.close()
  }
})
