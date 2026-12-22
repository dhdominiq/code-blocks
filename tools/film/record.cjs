// Plays the scenes in the real program and records its window.
// Usage, from the project folder after "npm run build": node tools/film/record.cjs <pl|en> <work folder>
const { _electron } = require('@playwright/test')
const fs = require('fs'), path = require('path')
const lang = process.argv[2], S = path.resolve(process.argv[3]), T = (pl, en) => (lang === 'pl' ? pl : en)
const scenes = require('./scenes.json'), length = JSON.parse(fs.readFileSync(path.join(S, lang + '.json')))
const out = path.join(S, 'rec-' + lang), home = path.join(out, 'home'), docs = path.join(out, 'd'), work = path.join(docs, T('Moje programy', 'My programs')), fr = path.join(out, 'frames')
fs.rmSync(out, { recursive: true, force: true })
for (const d of [home, work, fr]) fs.mkdirSync(d, { recursive: true })
const W = 1360, H = 765
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => Date.now() / 1000
const write = (n, t) => { const f = path.join(work, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); return f }

const imie = T('imie', 'name'), v = T('liczby', 'numbers'), fn = T('silnia', 'factorial'), res = T('wynik', 'result'), age = T('wiek', 'age')
const BAD = `#include <iostream>\n\nusing namespace std;\n\nint main()\n{\n    int ${age} = 16\n    cout << "${T('Mam', 'I am')} " << ${age} << "${T(' lat', ' years old')}" << endl;\n    return 0;\n}\n`
const MESS = `#include <iostream>\n#include <vector>\n\nusing namespace std;\n\nint main()\n{\nvector<int> ${v}={4,8,15};\n  int ${T('suma', 'sum')}=0;\n      for(int x:${v}){${T('suma', 'sum')}+=x;}\n   cout<<${T('suma', 'sum')}<<endl;\n return 0;}\n`
const DBG = `#include <iostream>\n\nusing namespace std;\n\nint ${fn}(int n)\n{\n    int ${res} = 1;\n    for (int i = 2; i <= n; i++)\n        ${res} = ${res} * i;\n    return ${res};\n}\n\nint main()\n{\n    cout << ${fn}(5) << endl;\n    return 0;\n}\n`
const DBL = `#include <iostream>\n\nusing namespace std;\n\nint main()\n{\n    int n;\n    cin >> n;\n    cout << n * n << endl;\n    return 0;\n}\n`
const file = T('liczby.txt', 'numbers.txt'), ans = T('wyniki.txt', 'results.txt')
const EXAM = `#include <fstream>\n#include <iostream>\n\nusing namespace std;\n\nint main()\n{\n    ifstream ${T('dane', 'data')}("${file}");\n    ofstream ${T('wyniki', 'results')}("${ans}");\n\n    int x, a = 0, b = 0, c = 0;\n    while (${T('dane', 'data')} >> x)\n    {\n        int ${T('odwrotnie', 'reversed')} = 0, ${T('cyfry', 'digits')} = 0;\n        for (int n = x; n > 0; n /= 10)\n        {\n            ${T('odwrotnie', 'reversed')} = ${T('odwrotnie', 'reversed')} * 10 + n % 10;\n            ${T('cyfry', 'digits')} += n % 10;\n        }\n        if (${T('odwrotnie', 'reversed')} == x)\n            a++;\n        \n\n        bool ${T('pierwsza', 'prime')} = x > 1;\n        for (int d = 2; d * d <= x; d++)\n            if (x % d == 0)\n                ${T('pierwsza', 'prime')} = false;\n        if (${T('pierwsza', 'prime')} && x > b)\n            b = x;\n    }\n    ${T('wyniki', 'results')} << "1. " << a << endl;\n    ${T('wyniki', 'results')} << "2. " << b << endl;\n    ${T('wyniki', 'results')} << "3. " << c << endl;\n    return 0;\n}\n`
const last = write(T('kalkulator.cpp', 'calculator.cpp'), DBL)
const older = [write(T('gwiazdki.cpp', 'stars.cpp'), DBL), write(T('srednia.cpp', 'average.cpp'), DBL)]
fs.writeFileSync(path.join(home, 'settings.json'), JSON.stringify({ lang, theme: 'dark', workFolder: work, tourDone: true }))
fs.writeFileSync(path.join(home, 'session.json'), JSON.stringify({ files: [last], active: last, recent: [last, ...older] }))

;(async () => {
  const app = await _electron.launch({ args: ['.', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--force-device-scale-factor=2'], env: { ...process.env, CEPLUS_USER_DATA: home } })
  const frames = [], marks = [], cams = [], keys = []
  let failed, page
  try {
    page = await app.firstWindow()
    page.setDefaultTimeout(20000)
    page.on('pageerror', (e) => { throw e })
    await page.waitForFunction(() => window.__ceplus?.state().ready && window.__ceplus.state().tools)
    await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [W, H])
    await page.evaluate((docs) => {
      // A pointer that the recording can see, and a short name for the folder used here.
      const ns = 'http://www.w3.org/2000/svg', c = document.createElement('div'), s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path')
      c.style.cssText = 'position:fixed;left:0;top:0;width:24px;height:24px;z-index:99992;pointer-events:none;transform:translate(700px,640px)'
      s.setAttribute('viewBox', '0 0 24 24'); for (const [k, x] of [['d', 'M4 2l15 11.5-6.8.9L16 22l-3 1.4-3.7-7.6L4 20z'], ['fill', '#fff'], ['stroke', '#111'], ['stroke-width', '1.4']]) p.setAttribute(k, x)
      s.append(p); c.append(s); document.body.append(c)
      addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)` }, true)
      addEventListener('mousedown', (e) => {
        const r = document.createElement('div'); r.style.cssText = `position:fixed;left:${e.clientX - 20}px;top:${e.clientY - 20}px;width:40px;height:40px;border-radius:50%;background:#5aa2ff66;z-index:99991;pointer-events:none`
        document.body.append(r); r.animate([{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1.1)', opacity: 0 }], 420).onfinish = () => r.remove()
      }, true)
      const tidy = () => {
        const w = document.createTreeWalker(document.getElementById('root'), NodeFilter.SHOW_TEXT)
        for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.includes(docs)) n.nodeValue = n.nodeValue.replaceAll(docs, '~/Documents')
        for (const i of document.querySelectorAll('input[readonly]')) if (i.value.includes(docs)) i.value = i.value.replaceAll(docs, '~/Documents')
        requestAnimationFrame(tidy)
      }
      tidy()
    }, docs)
    const state = (f) => page.evaluate(`(${f})(window.__ceplus.state())`)
    const until = async (f, what) => { for (let i = 0; i < 500; i++) { if (await f()) return; await sleep(40) } throw new Error('timeout: ' + what) }
    const loc = (s) => (typeof s === 'string' ? page.locator(s).first() : s)
    let mx = 700, my = 640
    const to = async (x, y) => { const a = mx, b = my, n = Math.round(12 + Math.hypot(x - a, y - b) / 40); for (let i = 1; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); await page.mouse.move(a + (x - a) * e, b + (y - b) * e); await sleep(14) } mx = x; my = y }
    const point = async (s) => { const l = loc(s); await l.waitFor(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await to(b.x + Math.min(b.width / 2, 200), b.y + b.height / 2) }
    const click = async (s) => { await point(s); await sleep(180); await page.mouse.click(mx, my); await sleep(220) }
    const type = (t, delay = 50) => page.keyboard.type(t, { delay })
    const press = async (k, label) => { if (label) keys.push([now(), label]); await page.keyboard.press(k) }
    /** The camera moves so that this part fills the picture; without arguments, back to the whole window. */
    const look = async (s, zoom = 1.5, dx = 0, dy = 0) => {
      if (!s) return void cams.push([now(), W / 2, H / 2, 1])
      const b = typeof s === 'string' ? await loc(s).boundingBox() : { ...s, width: 0, height: 0 }
      cams.push([now(), b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, zoom])
    }
    const scene = async (id) => {
      const p = marks.at(-1)
      if (p) await sleep(Math.max(0, (p[0] + length[p[1]] + 0.55 - now()) * 1000))
      marks.push([now(), id])
    }
    const cmd = (c) => app.evaluate(({ BrowserWindow }, c) => BrowserWindow.getAllWindows()[0].webContents.send('event', 'command', c), c)
    const open = async (f) => { await cmd('open:' + f); await until(async () => (await state('(s)=>s.active')) === f, 'open ' + f); await until(() => page.locator('.monaco-editor .view-line').count(), 'text'); await sleep(350) }
    const line = async (n) => { await page.evaluate((n) => { const e = window.__ceplus; e.line(n) }, n); await sleep(150); await page.keyboard.press('End') }
    const idle = () => until(async () => !(await state('(s)=>s.running||s.building')), 'program end')
    const ready = () => until(async () => (await state('(s)=>s.lsp')) === 'on', 'hints')

    const cdp = await page.context().newCDPSession(page)
    cdp.on('Page.screencastFrame', (f) => {
      const n = String(frames.length).padStart(6, '0') + '.jpg'; fs.writeFileSync(path.join(fr, n), Buffer.from(f.data, 'base64')); frames.push([f.metadata.timestamp, n])
      cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
    })
    await sleep(500)
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: W * 2, maxHeight: H * 2, everyNthFrame: 1 })
    await sleep(500)
    await scene('intro')

    await scene('start'); await look('.launcher', 1.22)
    await sleep(900); await point('[data-start=project]'); await sleep(900); await point('[data-start=program]'); await sleep(800); await point('[data-start=continue]'); await sleep(900)
    await click('[data-start=program]'); await until(async () => (await state('(s)=>s.docs.length')) === 1, 'new file'); await look()

    await scene('write'); await ready(); await sleep(900); await look({ x: 560, y: 260 }, 1.55)
    await line(7); await press('Shift+Home'); await sleep(300)
    await type(`string ${imie};`, 60); await press('Enter'); await sleep(200)
    await type(`cout << "${T('Jak masz na imie? ', 'What is your name? ')}`, 45); await press('End'); await type(';'); await press('Enter')
    await type('ci', 160); await page.locator('.suggest-widget.visible').waitFor(); await sleep(1100); await type('n', 100); await press('Escape'); await type(` >> ${imie};`, 60); await press('Enter')
    await type(`cout << "${T('Czesc, ', 'Hello, ')}`, 45); await press('End'); await type(` << ${imie} << endl;`, 45); await press('Escape'); await sleep(500)

    await scene('save'); await look(); await sleep(500); await press('ControlOrMeta+s', 'Ctrl + S'); await page.locator('.save').waitFor(); await look('.save', 1.7); await sleep(1300)
    await press('ControlOrMeta+a'); await type(T('powitanie', 'greeting'), 95); await sleep(1000); await press('Enter', 'Enter'); await page.locator('.save').waitFor({ state: 'detached' }); await sleep(300); await look('.tabs', 1.7, -300, 60); await sleep(1500)

    await scene('run'); await look(); await sleep(400); await click('[data-cmd="run.buildRun"]')
    await until(async () => (await state('(s)=>s.running')) && (await page.evaluate(() => window.__ceplus.console())).includes('?'), 'prompt')
    await look('.bottom', 1.7, -240, -40); await sleep(1300); await type(T('Zosia', 'Anna'), 130); await press('Enter'); await idle(); await sleep(1900); await look()

    await open(write(T('blad.cpp', 'mistake.cpp'), BAD)); await scene('error'); await click('[data-cmd="run.buildRun"]'); await page.locator('.problem.error').first().waitFor(); await look({ x: 620, y: 330 }, 1.5); await sleep(3300)
    await line(7); await type(';'); await sleep(800); await look(); await click('[data-cmd="run.buildRun"]'); await until(async () => (await page.evaluate(() => window.__ceplus.console())).includes('16'), '16'); await idle(); await sleep(1100)

    await open(write(T('lista.cpp', 'list.cpp'), MESS)); await ready(); await scene('tidy'); await look({ x: 700, y: 240 }, 1.3); await sleep(1500); await click('[data-cmd="edit.format"]'); await sleep(2100); await look()

    await open(write(T('silnia.cpp', 'factorial.cpp'), DBG)); await scene('debug'); await line(9); await sleep(400); await press('F5', 'F5'); await sleep(900)
    await click('[data-cmd="debug.start"]'); await until(async () => (await state("(s)=>s.debug==='paused'?1:0")) === 1, 'breakpoint'); await sleep(700); await look({ x: 1000, y: 260 }, 1.3); await sleep(1200)
    for (let i = 0; i < 6; i++) { const n = await state('(s)=>s.stops'); await press('F7', 'F7'); await until(async () => (await state('(s)=>s.stops')) > n && (await state('(s)=>s.debug')) === 'paused', 'step'); await sleep(720) }
    await sleep(500); await look(); await click('[data-cmd="debug.stop"]'); await until(async () => (await state('(s)=>s.debug')) === 'off', 'debug end')

    await scene('project'); await click('[data-cmd=new]'); await look({ x: 200, y: 120 }, 1.5); await sleep(500); await click(page.getByRole('menuitem', { name: T('Nowy projekt', 'New project') })); await look(); await sleep(300)
    const name = page.locator('.form input').first(); await click(name); await press('ControlOrMeta+a'); await type(T('Gra', 'Game'), 130); await sleep(1300); await click(page.getByRole('button', { name: T('Utwórz', 'Create') })); await until(async () => (await state('(s)=>s.projects.length')) === 1, 'project'); await look({ x: 200, y: 160 }, 1.6); await sleep(1900); await look()

    await open(write(T('kwadrat.cpp', 'square.cpp'), DBL)); await scene('tests'); await click('[data-tab=tests]'); await look('.bottom', 1.22, 0, -60)
    const add = page.getByRole('button', { name: T('Dodaj test', 'Add test') }); await click(add); await click(add)
    const areas = page.locator('.test textarea'); for (const [i, x] of ['5', '25', '9', '80'].entries()) { await click(areas.nth(i)); await type(x, 40) }
    await click(page.getByRole('button', { name: T('Sprawdź wszystkie', 'Check all') })); await page.locator('.verdict.fail').waitFor(); await page.locator('.verdict.pass').waitFor(); await sleep(2100); await look()

    await scene('course'); await click('[data-side=learn]'); await look('.side', 1.45, 180, -60); await sleep(400); await click('[data-chapter="3"]'); await sleep(900); await click('[data-chapter="0"]'); await sleep(200); await click('[data-lesson=hello]'); await sleep(900); await look({ x: 330, y: 420 }, 1.4)
    await click('[data-learn=check]'); await page.locator('.learn-no').waitFor(); await sleep(1700); await look()

    const lp = await state('(s)=>s.active'); void lp
    write(path.join(T('Matura', 'Exam'), T('liczby', 'numbers'), T('liczby.cpp', 'numbers.cpp')), EXAM)
    await scene('exam'); await click('[data-side=exam]'); await look('.side', 1.45, 180, -60); await sleep(1500); await click('[data-task=numbers]'); await until(async () => (await page.evaluate(() => window.__ceplus.text())).includes(ans), 'task'); await sleep(2600)
    await click('[data-exam=check]'); await page.locator('.parts .no').waitFor(); await sleep(600); await page.locator('.parts').scrollIntoViewIfNeeded(); await sleep(1300)

    await scene('fix'); await point('.parts .no small'); await sleep(900); await look({ x: 620, y: 330 }, 1.4); await line(22); await type(`if (x % ${T('cyfry', 'digits')} == 0)`, 55); await press('Escape'); await press('Enter'); await type('    c++;', 70); await press('Escape'); await sleep(600)
    await look('.side', 1.4, 180, 40); await click('[data-exam=check]'); await page.locator('.learn-ok').waitFor(); await sleep(2100); await look()

    await scene('mock'); await click('.learn-back'); await click('[data-exam=setup]'); await look('.modal', 1.5); await sleep(400); await click('[data-pick=tasks-2]'); await sleep(200); await click('[data-exam=begin]'); await page.locator('.tool.clock').waitFor(); await look({ x: 1150, y: 90 }, 1.7); await sleep(1700)
    await look(); await click('[data-exam=finish]'); await sleep(400); await click(page.getByRole('dialog').locator('.primary')); await page.locator('.exam-result').waitFor(); await look('.exam-result', 1.55); await sleep(2400); await press('Escape'); await look()

    await open(older[0]); await cmd('file.start'); await sleep(200); await press('Escape')
    await scene('theme'); await sleep(500); await click('[data-cmd="view.theme"]'); await sleep(2300)
    await scene('outro'); await sleep(length.outro * 1000 + 1500)
    marks.push([now(), 'end'])
    await cdp.send('Page.stopScreencast')
  } catch (e) { failed = e; await page?.screenshot({ path: path.join(out, 'fail.png') }).catch(() => {}) }
  await app.evaluate(({ app }) => app.exit(0)).catch(() => {})
  if (failed) { console.log(lang, 'FAILED in', marks.at(-1)?.[1], failed.message.slice(0, 600)); process.exit(1) }
  const t0 = frames[0][0], rel = (l) => l.map(([t, ...x]) => [t - t0, ...x])
  fs.writeFileSync(path.join(out, 'film.json'), JSON.stringify({ size: [W, H], frames: rel(frames), marks: rel(marks), cams: rel(cams), keys: rel(keys) }))
  console.log(lang, frames.length, 'frames', (marks.at(-1)[0] - t0).toFixed(1), 's; captions', scenes.length)
})()
