import { expect, test } from './app'

const PROG = '#include <iostream>\n#include <vector>\nusing namespace std;\nint kwadrat(int n)\n{\n    return n * n;\n}\nint main()\n{\n    vector<int> liczby = {1, 2};\n    \n    cout << kwadrat(3) << endl;\n}\n'

test('suggestions, colours and hover come from the real compiler', async ({ ide }) => {
  await ide.start()
  await ide.openAndWait(ide.write('p.cpp', PROG))
  await ide.hints()
  await expect.poll(() => ide.state((s) => s.symbols.map((x) => x.name))).toEqual(['kwadrat', 'main'])
  await ide.line(11)
  await ide.page.keyboard.press('End')
  await ide.page.keyboard.type('liczby.pus')
  await expect(ide.page.locator('.suggest-widget.visible')).toContainText('push_back', { timeout: 20000 })
  // A half-typed name is not reported while it is being chosen from the list.
  await ide.page.waitForTimeout(1800)
  expect(await ide.state((s) => Object.values(s.liveDiags).flat().filter((d) => d.severity === 'error').length)).toBe(0)
  await ide.page.keyboard.press('Enter')
  await expect.poll(ide.text).toContain('liczby.push_back')
  // clangd's token types reach the screen: a function has another colour than a variable.
  const colour = (w: string) => ide.page.evaluate((x) => {
    const el = [...document.querySelectorAll('.view-line span span')].find((e) => e.textContent === x)
    return el && getComputedStyle(el).color
  }, w)
  await expect.poll(async () => (await colour('kwadrat')) !== (await colour('liczby'))).toBe(true)
  // New results for the text just typed close an open tooltip; a person points at the word again.
  await expect(async () => {
    await ide.page.mouse.move(0, 0)
    await ide.page.locator('.view-line span span', { hasText: /^kwadrat$/ }).first().hover()
    await expect(ide.page.locator('.monaco-hover:visible').first()).toContainText('kwadrat', { timeout: 2500 })
  }).toPass({ timeout: 20000 })
})

test('live errors appear while typing and vanish in exam mode', async ({ ide }) => {
  await ide.start()
  await ide.openAndWait(ide.write('zywe.cpp', '#include <iostream>\nint main()\n{\n    int a = 1;\n    std::cout << a << b;\n}\n'))
  await ide.hints()
  await ide.page.click('[data-tab=problems]')
  await expect(ide.page.locator('.problem.error')).toContainText('Kompilator nie zna nazwy „b”', { timeout: 20000 })
  await ide.page.click('[data-cmd="view.exam"]')
  await ide.hints()
  await expect(ide.page.locator('.problem')).toHaveCount(0)
  await ide.line(4)
  await ide.page.keyboard.press('End')
  await ide.page.keyboard.type('std::co')
  await ide.page.waitForTimeout(1200)
  await expect(ide.page.locator('.suggest-widget.visible')).toHaveCount(0)
})

test('tidy up formats the code', async ({ ide }) => {
  await ide.start()
  await ide.openAndWait(ide.write('f.cpp', 'int main(){int a=1;if(a>0){a=2;}return a;}\n'))
  await ide.hints()
  await ide.page.click('[data-cmd="edit.format"]')
  await expect.poll(ide.text).toBe('int main()\n{\n    int a = 1;\n    if (a > 0)\n    {\n        a = 2;\n    }\n    return a;\n}\n')
})

test('snippets expand with Tab', async ({ ide }) => {
  await ide.start()
  await ide.openAndWait(ide.write('s.cpp', 'int main()\n{\n    \n}\n'))
  await ide.hints()
  await ide.line(3)
  await ide.page.keyboard.press('End')
  await ide.page.keyboard.type('for')
  await expect(ide.page.locator('.suggest-widget.visible')).toContainText('pętla for')
  await ide.page.keyboard.press('Tab')
  await expect.poll(ide.text).toContain('for (int i = 0; i < n; i++)\n    {')
})

test('search and replace in files', async ({ ide }) => {
  await ide.start()
  ide.write('dwa.h', '// stara nazwa\n')
  await ide.openAndWait(ide.write('raz.cpp', '// stara stara\nint main(){}\n'))
  await ide.page.keyboard.press('ControlOrMeta+Shift+f')
  await ide.page.fill('#search-input', 'stara')
  await expect(ide.page.locator('.hit')).toHaveCount(3)
  await ide.page.getByPlaceholder('Zamień na').fill('nowa $1')
  await ide.page.getByRole('button', { name: 'Zamień wszystkie' }).click()
  await ide.page.getByRole('dialog').getByRole('button', { name: 'Zamień wszystkie' }).click()
  await expect.poll(() => ide.read('dwa.h')).toBe('// nowa $1 nazwa\n')
  await expect.poll(() => ide.read('raz.cpp')).toBe('// nowa $1 nowa $1\nint main(){}\n')
})

test('Code::Blocks editing shortcuts', async ({ ide }) => {
  await ide.start()
  await ide.openAndWait(ide.write('k.cpp', 'int a;\nint b;\n'))
  await ide.page.locator('.monaco-editor').first().click()
  await ide.line(1)
  await ide.page.keyboard.press('ControlOrMeta+d')
  await expect.poll(ide.text).toBe('int a;\nint a;\nint b;\n')
  await ide.page.keyboard.press('ControlOrMeta+Shift+c')
  await expect.poll(ide.text).toBe('int a;\n// int a;\nint b;\n')
  await ide.page.keyboard.press('ControlOrMeta+b')
  expect(await ide.state((s) => Object.values(s.bookmarks)[0])).toEqual([2])
  await ide.page.keyboard.press('F5')
  expect(await ide.state((s) => Object.values(s.breakpoints)[0][0].line)).toBe(2)
  // Marks follow the text when lines are added above them.
  await ide.line(1)
  await ide.type('\n')
  expect(await ide.state((s) => Object.values(s.breakpoints)[0][0].line)).toBe(3)
  await ide.menu('edit.undo')
  await expect.poll(ide.text).toBe('int a;\n// int a;\nint b;\n')
})

test('right-click menu is readable in both themes and works', async ({ ide }) => {
  await ide.start()
  const f = ide.write('menu.cpp', PROG)
  await ide.openAndWait(f)
  await ide.hints()
  const menu = ide.page.locator('.context')
  const word = ide.page.locator('.view-line span span', { hasText: /^kwadrat$/ }).first()
  const seen = new Set<string>()
  for (let i = 0; i < 2; i++) {
    await word.click({ button: 'right' })
    await expect(menu.getByRole('menuitem', { name: 'Kopiuj' })).toBeVisible()
    const look = await menu.evaluate((el) => {
      const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
      const light = ([r, g, b]: number[]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, k) => n + v * [0.2126, 0.7152, 0.0722][k], 0)
      const back = rgb(getComputedStyle(el).backgroundColor)
      const text = rgb(getComputedStyle(el.querySelector('.menu-item:not(:disabled)')!).color)
      const [a, b] = [light(back), light(text)].sort((x, y) => y - x)
      return { back: back.join(), solid: back.length === 3 || back[3] === 1, contrast: (a + 0.05) / (b + 0.05) }
    })
    expect(look.solid).toBe(true)
    expect(look.contrast).toBeGreaterThan(7)
    seen.add(look.back)
    if (process.env.CEPLUS_SHOTS) await ide.page.screenshot({ path: `${process.env.CEPLUS_SHOTS}/menu-${i}.png` })
    await ide.page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await ide.menu('view.theme')
    await expect.poll(() => ide.page.evaluate(() => document.documentElement.dataset.theme)).toBe(i ? 'dark' : 'light')
  }
  expect(seen.size).toBe(2)
  await word.click({ button: 'right' })
  await expect(menu.getByRole('menuitem', { name: 'Wytnij' })).toBeDisabled()
  await menu.getByRole('menuitem', { name: /Zmień nazwę/ }).click()
  await expect(ide.page.locator('.rename-input')).toBeVisible()
  await ide.page.keyboard.press('Escape')
  // Copy and paste really move the text.
  await word.dblclick()
  await word.click({ button: 'right' })
  await menu.getByRole('menuitem', { name: 'Kopiuj' }).click()
  // A click past the end of a line puts the cursor at its end.
  await ide.page.locator('.view-line', { hasText: 'main()' }).click({ button: 'right' })
  await menu.getByRole('menuitem', { name: 'Wklej' }).click()
  await expect.poll(ide.text).toContain('int main()kwadrat\n')
})
