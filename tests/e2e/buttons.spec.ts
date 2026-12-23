import path from 'node:path'
import { expect, test, type Ide } from './app'

// Every button that can be seen and pressed has to do something, and nothing may fail.
const CODE = '#include <iostream>\n\nint suma(int a, int b)\n{\n    int wynik = a + b;\n    return wynik;\n}\n\nint main()\n{\n    std::cout << suma(2, 3) << std::endl;\n    return 0;\n}\n'

async function ready(ide: Ide, settings = {}) {
  await ide.start(settings)
  await ide.page.evaluate(() => {
    // Things that happen without a trace on the page.
    const w = window as unknown as { did: number }
    w.did = 0
    navigator.clipboard.writeText = async () => void w.did++
  })
  await ide.answer([])
}
const picture = async (ide: Ide) => (await ide.calls()).length + (await ide.page.evaluate(() => {
  const s = window.__ceplus.state()
  const fields = [...document.querySelectorAll('input, select, textarea')].map((e) => (e as HTMLInputElement).value + (e as HTMLInputElement).checked)
  const layout = [...document.querySelectorAll('.monaco-editor .view-lines, details, .side, .bottom, .stage')].map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, (e as HTMLDetailsElement).open] })
  return [(window as unknown as { did: number }).did, JSON.stringify(s), JSON.stringify(window.__ceplus.menus()), window.__ceplus.text(), window.__ceplus.console(), fields, JSON.stringify(layout), document.documentElement.outerHTML.replace(/style="[^"]*"|cursor-\w+/g, '')].join('\n')
}))

/** Presses the buttons inside `area` one after another, each time from the same starting point. */
async function pressAll(ide: Ide, area: string, setup: () => Promise<void>) {
  const { page } = ide
  const find = () => page.locator(`${area} :is(button, summary, [role=switch]):not([disabled]):not([aria-disabled=true]):not([aria-selected=true]):not([aria-checked=true]):not([aria-current=true])`)
  // A slow computer shows the area a moment after the command.
  const begin = async () => { await setup(); await find().first().waitFor({ state: 'attached' }) }
  await begin()
  const names = await find().evaluateAll((l) => l.map((e) => e.checkVisibility() ? (e.getAttribute('data-cmd') || e.getAttribute('aria-label') || (e.tagName === 'INPUT' ? e.closest('label') : e)?.textContent || '').trim() || '?' : ''))
  expect(names.length).toBeGreaterThan(0)
  const dead: string[] = []
  for (let i = 0; i < names.length; i++) await test.step(`${area} ${names[i]}`, async () => {
    if (!names[i]) return
    expect(names[i], `button ${i} in ${area} has no name`).not.toBe('?')
    if (i) await begin()
    const b = find().nth(i)
    if (!(await b.count())) return
    const before = await picture(ide)
    // If nothing happens, the report says whether the click arrived, where, and if the reaction was only late.
    await page.evaluate(() => {
      const w = window as unknown as { hit: string }
      w.hit = 'no click arrived'
      window.addEventListener('click', (e) => { const b = (e.target as Element).closest('button, summary, label'); w.hit = `click on ${b?.getAttribute('data-cmd') || b?.getAttribute('aria-label') || b?.textContent || 'something else'}` }, { capture: true, once: true })
    })
    const from = Date.now()
    // A switch is an invisible box inside its label.
    if (await b.evaluate((e) => e.tagName === 'INPUT')) await b.locator('xpath=..').click({ timeout: 4000 })
    else await b.click({ timeout: 4000 })
    await expect.poll(async () => (await picture(ide)) !== before, { timeout: 2500 }).toBe(true).catch(async () => {
      const late = (await picture(ide)) !== before
      const [hit, dialog] = await page.evaluate(() => [(window as unknown as { hit: string }).hit, window.__ceplus.state().dialog?.kind ?? 'none'])
      dead.push(`${names[i]} (${hit}; dialog: ${dialog}; ${late ? 'changed late' : 'no change'} after ${Date.now() - from} ms)`)
    })
  })
  expect(dead, `buttons in ${area} that do nothing`).toEqual([])
}
const calm = async (ide: Ide) => {
  const { page } = ide
  for (let i = 0; i < 4 && (await page.locator('.veil, .popup, .tour').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(60) }
  // A build may still be on its way to starting the program.
  let quiet = 0
  await expect.poll(async () => {
    const s = await ide.state((s) => [s.building && 'building', s.running && 'running', s.checking && 'checking', s.debug !== 'off' && s.debug].filter(Boolean).join())
    if (/paused|starting|running/.test(s)) await ide.menu('run.stop')
    quiet = s ? 0 : quiet + 1
    return s || (quiet > 1 ? 'calm' : 'wait')
  }, { timeout: 20000, intervals: [60] }).toBe('calm')
}

test('every button of the toolbar, tabs, status bar and side panel tabs', async ({ ide }) => {
  test.setTimeout(150000)
  await ready(ide)
  const f = ide.write('suma.cpp', CODE)
  const g = ide.write('druga.cpp', CODE)
  const setup = async () => {
    await calm(ide)
    await ide.openAndWait(g)
    await ide.openAndWait(f)
    if (await ide.state((s) => s.side !== 'files' || !s.sideOpen)) await ide.page.click('[data-side=files]')
    if (!(await ide.state((s) => s.bottomOpen))) await ide.menu('view.bottom')
    // Something to undo.
    await ide.type(' ')
  }
  for (const area of ['.toolbar', '.tabs', '.side-tabs', '.bottom-tabs', '.status']) await pressAll(ide, area, setup)
})

test('every button of the start window, the start page and the "new" menu', async ({ ide }) => {
  test.setTimeout(150000)
  const f = ide.write('suma.cpp', CODE)
  await ready(ide)
  await ide.openAndWait(f)
  const shut = async () => { await calm(ide); for (const d of await ide.state((s) => s.docs.map((x) => x.path))) { void d; await ide.menu('file.close') } await expect.poll(() => ide.state((s) => s.docs.length)).toBe(0) }
  await pressAll(ide, '.start', shut)
  await pressAll(ide, '.launcher', async () => { await shut(); await ide.menu('file.start') })
  await pressAll(ide, '.popup', async () => { await shut(); await ide.page.click('[data-cmd=new]') })
})

test('every button of the dialogs', async ({ ide }) => {
  test.setTimeout(150000)
  await ready(ide)
  const f = ide.write('suma.cpp', CODE)
  const dialog = (id: string, tab?: string) => async () => { await calm(ide); if (await ide.state((s) => s.docs.length !== 1)) await ide.openAndWait(f); await ide.menu(id); await expect(ide.page.locator('.modal')).toBeVisible(); if (tab) await ide.page.click(tab) }
  for (const [id, ...tabs] of [['file.settings', '[data-settings=editor]', '[data-settings=compiler]', '[data-settings=run]'], ['help.about'], ['help.shortcuts'], ['exam.start'], ['file.new', '[data-new=project]', '[data-new=file]', '[data-new=class]']]) {
    await pressAll(ide, '.modal', dialog(id))
    for (const tab of tabs) await pressAll(ide, '.modal', dialog(id, tab))
  }
})

test('every button of the side panels', async ({ ide }) => {
  test.setTimeout(150000)
  await ready(ide)
  const f = ide.write('suma.cpp', CODE)
  const panel = (id: string, more?: () => Promise<unknown>) => async () => { await calm(ide); await ide.openAndWait(f); await ide.menu(id); await more?.() }
  await pressAll(ide, '.side-body', panel('exam.open', () => ide.page.evaluate(() => { const b = document.querySelector<HTMLElement>('.learn-back'); b?.click() })))
  await pressAll(ide, '.side-body', panel('exam.open', async () => { if (!(await ide.page.locator('.learn').count())) await ide.page.click('[data-task=words]') }))
  await pressAll(ide, '.side-body', panel('help.learn'))
  await pressAll(ide, '.side-body', panel('help.learn', () => ide.page.locator('[data-lesson]').first().click()))
})

test('every command of every menu', async ({ ide }) => {
  test.setTimeout(170000)
  await ready(ide)
  // Cut and copy use the real clipboard; its text is put back at the end.
  const clip = await ide.app.evaluate(({ clipboard }) => clipboard.readText())
  const { page } = ide
  await ide.menu('file.new')
  await page.click('[data-new=project]')
  await page.locator('.form input').first().fill('Gra')
  await page.getByRole('button', { name: 'Utwórz' }).click()
  await expect.poll(() => ide.state((s) => s.projects.length)).toBe(1)
  const f = path.join(ide.work, 'Gra', 'main.cpp')
  await expect.poll(() => ide.state((s) => s.active)).toBe(f)
  const other = ide.write('inny.cpp', CODE)
  await ide.openAndWait(other)
  await ide.hints()
  const list = await page.evaluate(() => window.__ceplus.menus().flatMap((m) => m.items.flatMap((x) => x.items ?? [x])).map((x) => x.id).filter((x): x is string => !!x))
  expect(list.length).toBeGreaterThan(80)
  expect(new Set(list).size).toBe(list.length)
  // Full screen is left to the system; quitting and printing have tests of their own.
  const skip = ['view.full', 'file.quit', 'file.print']
  const dead: string[] = []
  const off: string[] = []
  for (const id of list.filter((x) => !skip.includes(x))) await test.step(id, async () => {
    await calm(ide)
    if (!(await ide.state((s) => s.projects.length))) { await ide.open(path.join(ide.work, 'Gra', 'Gra.cbp')); await expect.poll(() => ide.state((s) => s.projects.length)).toBe(1); await page.waitForTimeout(500) }
    await ide.openAndWait(f)
    await ide.openAndWait(other)
    if (/^(search\.(next|prev|bracket)|edit\.(delete|move|copyLine|upper|lower|indent|outdent|join|nextBookmark|prevBookmark|clearBookmarks|unfold)|view\.zoomReset)/.test(id)) {
      await ide.line(5)
      await page.keyboard.press('Home')
      if (id === 'edit.lower') { await page.keyboard.press('Shift+End'); await ide.menu('edit.upper') }
      if (/upper|search\.(next|prev)/.test(id)) for (let i = 0; i < 9; i++) await page.keyboard.press('Shift+ArrowRight')
      if (/edit\.(next|prev|clear)Bookmark/.test(id)) { await ide.menu('edit.bookmark'); await ide.line(2) }
      if (id === 'edit.unfoldAll') await ide.menu('edit.foldAll')
      if (id === 'view.zoomReset') await ide.menu('view.zoomIn')
      if (id === 'search.bracket') await ide.line(4)
      await page.waitForTimeout(150)
    }
    if (/undo|redo|save|trim|format/.test(id)) { await ide.type('int  q ;   \n'); if (/redo/.test(id)) await ide.menu('edit.undo') }
    if (/debug\.(clear|watch)/.test(id)) { await ide.line(5); await page.keyboard.press('End'); await page.keyboard.press('Shift+Home'); if (id === 'debug.clear') await ide.menu('debug.breakpoint') }
    await page.waitForTimeout(80)
    const on = await page.evaluate((x) => window.__ceplus.menus().flatMap((m) => m.items.flatMap((y) => y.items ?? [y])).find((y) => y.id === x)?.enabled !== false, id)
    if (!on) return void off.push(id)
    const cursor = () => page.evaluate(() => JSON.stringify(window.__ceplus.state().cursor) + JSON.stringify([...document.querySelectorAll<HTMLElement>('.selected-text, .cursor, .suggest-widget')].map((e) => [e.style.cssText, e.className])))
    const before = (await picture(ide)) + (await cursor())
    await ide.menu(id)
    await expect.poll(async () => (await picture(ide)) + (await cursor()) !== before, { timeout: 2500 }).toBe(true).catch(() => dead.push(id))
  })
  await ide.app.evaluate(({ clipboard }, x) => clipboard.writeText(x), clip)
  expect(dead, 'commands that do nothing').toEqual([])
  console.log('off in this state:', off.join(' '))
})
