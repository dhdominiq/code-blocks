import fs from 'node:fs'
import { expect, test } from './app'

test('first start: a ready program and a tour that can be followed, repeated and skipped', async ({ ide }) => {
  await ide.start({ tourDone: false, startScreen: 'last' })
  const { page } = ide
  await expect.poll(ide.text).toContain('Witaj, świecie!')
  const box = page.locator('.tour-box')
  const titles: string[] = []
  for (let i = 1; i <= 9; i++) {
    await expect(box.locator('small')).toHaveText(`${i} / 9`)
    titles.push((await box.locator('h2').textContent())!)
    // The box is inside the window and does not cover the thing it explains.
    const [b, h] = [(await box.boundingBox())!, (await page.locator('.tour-hole').boundingBox())!]
    const view = await page.evaluate(() => [innerWidth, innerHeight])
    expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= view[0] && b.y + b.height <= view[1], `step ${i}`).toBe(true)
    if (i > 1) expect(b.x + b.width <= h.x || h.x + h.width <= b.x || b.y + b.height <= h.y || h.y + h.height <= b.y, `step ${i} covers`).toBe(true)
    if (process.env.CEPLUS_SHOTS) await page.screenshot({ path: `${process.env.CEPLUS_SHOTS}/tour-${i}.png` })
    await page.click('[data-tour=next]')
  }
  expect(new Set(titles).size).toBe(9)
  await expect(box).toHaveCount(0)
  expect(JSON.parse(ide.readHome('settings.json')).tourDone).toBe(true)
  await page.keyboard.press('F9')
  await ide.saveAs()
  await ide.finished()
  expect(await ide.console()).toContain('Witaj, świecie!')
  await ide.menu('help.tour')
  await expect(box.locator('small')).toHaveText('1 / 9')
  await page.keyboard.press('ArrowRight')
  await expect(box.locator('small')).toHaveText('2 / 9')
  await page.click('[data-tour=skip]')
  await expect(box).toHaveCount(0)
  expect(fs.readdirSync(ide.work).filter((f) => f.endsWith('.cpp'))).toEqual(['program1.cpp'])
})

test('compiler settings from Code::Blocks work: definitions, options, arguments', async ({ ide }) => {
  await ide.start()
  const { page } = ide
  await ide.openAndWait(ide.write('opcje.cpp', '#include <iostream>\nint main(int argc, char **argv)\n{\n    std::cout << LICZBA << " " << argc << " " << argv[1] << std::endl;\n}\n'))
  await ide.menu('run.settings')
  await page.fill('[data-setting=defines]', 'LICZBA=42')
  await page.fill('[data-setting=extraFlags]', '-Wshadow')
  await page.keyboard.press('Tab')
  await page.locator('label', { has: page.locator('[data-setting=optimize]') }).click()
  if (process.env.CEPLUS_SHOTS) await page.screenshot({ path: `${process.env.CEPLUS_SHOTS}/settings.png` })
  await page.click('[data-settings=run]')
  await page.fill('[data-setting=programArgs]', '"dwa slowa" x')
  await page.keyboard.press('Enter')
  await page.click('[data-settings=look]')
  await page.selectOption('[data-setting=codeColors]', 'classic')
  await page.keyboard.press('Escape')
  await page.keyboard.press('F9')
  await ide.finished()
  expect(await ide.console()).toContain('42 3 dwa slowa')
  expect(await ide.state((s) => s.log.map((l) => l.text).join())).toMatch(/-DLICZBA=42.*-Wshadow.*-O2/)
})

test('a half-written line is not called wrong until the typing stops; a missing brace names its pair', async ({ ide }) => {
  await ide.start()
  await ide.openAndWait(ide.write('pisze.cpp', 'int main()\n{\n    \n    return 0;\n}\n'))
  await ide.hints()
  await ide.line(3)
  await ide.page.keyboard.press('End')
  for (const c of 'int liczba = 5') {
    await ide.page.keyboard.type(c)
    await ide.page.waitForTimeout(90)
    expect(await ide.state((s) => Object.values(s.liveDiags).flat().filter((d) => d.severity === 'error').length)).toBe(0)
  }
  const at = () => ide.state((s) => Object.values(s.liveDiags).flat().filter((d) => d.severity === 'error').map((d) => d.line))
  await expect.poll(at, { timeout: 20000 }).toEqual([3])
  await expect(ide.page.locator('.inline-problem.error')).toContainText('Brakuje średnika')
  await ide.openAndWait(ide.write('klamra.cpp', 'int main()\n{\n    if (1)\n    {\n        return 1;\n    return 0;\n}\n'))
  await ide.page.keyboard.press('F9')
  await ide.page.click('[data-tab=problems]')
  await expect(ide.page.locator('.problem.error').first()).toContainText('z linii 2', { timeout: 20000 })
})

test('work from the first version of the course is carried over', async ({ ide }) => {
  ide.write('Kurs/05-for.cpp', '// moje rozwiazanie\nint main() {}\n')
  await ide.start()
  await ide.menu('help.learn')
  await ide.page.click('[data-chapter="2"]')
  await ide.page.click('[data-lesson=for]')
  await expect.poll(ide.text).toContain('moje rozwiazanie')
  expect(ide.read('Kurs/05-for.cpp')).toContain('moje rozwiazanie')
  await ide.menu('help.about')
  await expect(ide.page.getByRole('dialog')).toContainText('© 2026 Dominik Pala')
  await expect(ide.page.getByRole('dialog')).toContainText(`CePlus ${JSON.parse(fs.readFileSync('package.json', 'utf8')).version}`)
  if (process.env.CEPLUS_SHOTS) await ide.page.screenshot({ path: `${process.env.CEPLUS_SHOTS}/about.png` })
})
