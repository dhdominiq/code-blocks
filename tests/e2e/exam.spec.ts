import fs from 'node:fs'
import path from 'node:path'
import { EXAM, examText } from '../../src/shared/exam'
import { expect, test } from './app'

const task = EXAM[0]
const text = examText(task, 'pl')
/** Changes the file from outside, as another editor would; typing would close the brackets a second time. */
const fill = async (ide: import('./app').Ide, code: string) => {
  const f = (await ide.state((s) => s.active))!
  await expect.poll(() => ide.state((s) => s.docs.some((d) => d.dirty))).toBe(false)
  fs.writeFileSync(f, code)
  fs.utimesSync(f, new Date(), new Date(Date.now() + 5000))
  await ide.page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect.poll(async () => (await ide.text()).replace(/\r/g, '')).toBe(code)
}

test('an exam task: read it, run, check part by part, solve, start over', async ({ ide }) => {
  await ide.start()
  const { page } = ide
  await page.click('[data-cmd="exam.open"]')
  await page.click(`[data-task=${task.id}]`)
  await expect.poll(ide.text).toContain(text.dataFile)
  await page.click('[data-exam=check]')
  await expect(page.locator('.learn [role=status]')).toContainText('W pliku z odpowiedziami nic nie ma', { timeout: 30000 })
  // One good answer gives the points of that part only.
  await fill(ide, `#include <fstream>\nint main()\n{\n    std::ofstream w("wyniki.txt");\n    w << "1. ${text.answers[0]}\\n2. 1\\n";\n}\n`)
  await page.click('[data-exam=check]')
  await expect(page.locator('.learn [role=status]')).toContainText(`${task.parts[0].points} / 10 pkt`, { timeout: 30000 })
  await expect(page.locator('.parts li').nth(1)).toContainText('Twoja odpowiedź: 1')
  await expect(page.locator('.parts li').nth(2)).toContainText('Brak odpowiedzi')
  await fill(ide, text.solution)
  await page.click('[data-exam=check]')
  await expect(page.locator('.learn-ok')).toContainText('10 / 10 pkt', { timeout: 30000 })
  if (process.env.CEPLUS_SHOTS) await page.screenshot({ path: `${process.env.CEPLUS_SHOTS}/exam.png` })
  await page.click('.learn-back')
  await expect(page.locator(`[data-task=${task.id}]`)).toContainText('10 / 10 pkt')
  await page.click(`[data-task=${task.id}]`)
  await page.click('[data-exam=reset]')
  await page.getByRole('dialog').locator('.danger').click()
  await expect.poll(async () => (await ide.text()).replace(/\r/g, '')).toBe(text.start)
})

test('mock exam: no help, the clock survives a restart, the result at the end', async ({ ide }) => {
  await ide.start()
  const { page } = ide
  await ide.menu('exam.start')
  await page.click('[data-pick=tasks-2]')
  await page.click('[data-exam=begin]')
  await expect(page.locator('.tool.clock')).toContainText(/59:\d\d/)
  await expect(page.locator('[data-side=learn]')).toBeDisabled()
  await expect(page.locator('.learn summary')).toHaveCount(0)
  await expect(page.locator('[data-exam=check]')).toHaveCount(0)
  expect(await ide.state((s) => s.settings.examMode)).toBe(true)
  await ide.menu('view.exam')
  await ide.menu('help.learn')
  expect(await ide.state((s) => [s.settings.examMode, s.side].join())).toBe('true,exam')
  const id = (await ide.state((s) => s.examTask))!
  await fill(ide, examText(EXAM.find((x) => x.id === id)!, 'pl').solution)
  await expect.poll(() => ide.state((s) => s.docs.some((d) => d.dirty))).toBe(false)
  await page.waitForTimeout(700)
  await ide.app.close()
  await ide.start()
  await expect(ide.page.locator('.tool.clock')).toContainText(/5\d:\d\d/)
  await ide.page.click('[data-exam=finish]')
  await ide.page.getByRole('dialog').locator('.primary').click()
  await expect(ide.page.locator('.exam-result')).toContainText('10 / 20 pkt', { timeout: 40000 })
  await expect(ide.page.locator('.exam-result')).toContainText('50%')
  if (process.env.CEPLUS_SHOTS) await ide.page.screenshot({ path: `${process.env.CEPLUS_SHOTS}/exam-result.png` })
  await ide.page.keyboard.press('Escape')
  expect(await ide.state((s) => [s.settings.exam, s.settings.examMode])).toEqual([null, false])
})

test('when the time is over the exam ends by itself, and earlier work is kept', async ({ ide }) => {
  await ide.start({ exam: { tasks: ['numbers'], start: Date.now() - 30 * 60000 + 6000, minutes: 30, hintsOff: false } })
  await ide.menu('exam.finish')
  await expect(ide.page.getByRole('dialog')).toContainText('Zakończyć próbną maturę?')
  await expect(ide.page.locator('.exam-result')).toContainText('Czas minął', { timeout: 40000 })
  await ide.page.keyboard.press('Escape')
  await ide.page.click('[data-task=numbers]')
  await fill(ide, '// moje\nint main() {}\n')
  await ide.page.keyboard.press('ControlOrMeta+s')
  await ide.page.evaluate(() => { Math.random = () => 0 })
  await ide.menu('exam.start')
  await ide.page.click('[data-pick=tasks-4]')
  await ide.page.click('[data-exam=begin]')
  await expect(ide.page.locator('.tool.clock')).toBeVisible()
  const dir = path.dirname((await ide.state((s) => s.docs.find((d) => /liczby\.cpp$/.test(d.path))!.path)))
  // Whether this task was drawn or not, the text written before is still on the disk.
  expect(fs.readdirSync(dir).filter((f) => f.endsWith('.cpp')).some((f) => fs.readFileSync(path.join(dir, f), 'utf8').includes('// moje'))).toBe(true)
})
