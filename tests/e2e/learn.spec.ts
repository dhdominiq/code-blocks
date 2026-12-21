import { expect, test } from './app'

const shot = (n: string) => `${process.env.CEPLUS_SHOTS}/${n}.png`

test('course: open a lesson, fail, solve, go on, start over', async ({ ide }) => {
  await ide.start()
  const { page } = ide
  await page.click('[data-start=learn]')
  await expect(page.locator('[data-lesson]')).toHaveCount(7)
  if (process.env.CEPLUS_SHOTS) await page.screenshot({ path: shot('learn-list') })
  await page.click('[data-learn=next]')
  await expect.poll(() => ide.state((s) => s.active)).toMatch(/Kurs.01-start\.cpp$/)
  await page.click('[data-learn=run]')
  await ide.finished()
  expect(await ide.console()).toContain('Cześć!')
  await page.click('[data-learn=check]')
  await expect(page.locator('.learn-no')).toBeVisible({ timeout: 30000 })
  expect(await ide.state((s) => s.settings.lessonsDone)).toEqual([])
  if (process.env.CEPLUS_SHOTS) await page.screenshot({ path: shot('learn-fail') })
  // The task comment is on line 12; write the answer below it.
  await page.locator('.view-line').first().click()
  await ide.line(12)
  await page.keyboard.press('End')
  await ide.type('\n    cout << "Uczę się C++" << endl;')
  await page.click('[data-learn=check]')
  await expect(page.locator('.learn-ok')).toBeVisible({ timeout: 30000 })
  expect(JSON.parse(ide.readHome('settings.json')).lessonsDone).toEqual(['hello'])
  await page.click('.learn-task [data-learn=next]')
  await expect.poll(() => ide.state((s) => s.active)).toMatch(/02-text\.cpp$/)
  // Coming back keeps the student's code; starting over restores the original.
  await page.click('.learn-back')
  await expect(page.locator('.lesson-mark.done')).toHaveCount(1)
  await page.click('[data-lesson=hello]')
  await expect.poll(ide.text).toContain('Uczę się C++" << endl')
  await page.click('[data-learn=reset]')
  await page.getByRole('dialog').getByRole('button', { name: 'Zacznij od nowa' }).click()
  await expect.poll(() => ide.read('Kurs/01-start.cpp')).not.toContain('Uczę się C++" << endl')
})

test('course: lessons with a data file and with a project', async ({ ide }) => {
  await ide.start({ theme: 'light', lang: 'en' })
  const { page } = ide
  await ide.menu('help.learn')
  await page.click('[data-chapter="5"]')
  await page.click('[data-lesson=files]')
  await expect.poll(() => ide.state((s) => s.active)).toMatch(/Course.29-files\.cpp$/)
  expect(ide.read('Course/dane.txt')).toContain('87')
  await page.click('[data-learn=check]')
  await expect(page.locator('.learn-no')).toBeVisible({ timeout: 30000 })
  await page.click('.learn-back')
  await page.click('[data-chapter="5"]')
  await page.click('[data-lesson=project]')
  await expect.poll(() => ide.state((s) => s.active)).toMatch(/32-project.account\.cpp$/)
  await expect.poll(() => ide.state((s) => s.projects.length)).toBe(1)
  const line = (await ide.text()).split('\n').findIndex((l) => l.includes('TASK')) + 1
  await page.locator('.view-line').first().click()
  await ide.line(line)
  await page.keyboard.press('End')
  await ide.type('\n    if (amount > balance)\n        return false;')
  await page.locator('summary').last().click()
  await page.click('[data-learn=check]')
  await expect(page.locator('.learn-ok')).toBeVisible({ timeout: 30000 })
  if (process.env.CEPLUS_SHOTS) await page.screenshot({ path: shot('learn-project') })
})
