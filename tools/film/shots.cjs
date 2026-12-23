// Takes the pictures for the web page (docs/img) from the real program. Usage, after "npm run build": node tools/film/shots.cjs <empty work folder>
const { _electron } = require('@playwright/test'), fs = require('fs'), path = require('path')
const root = path.resolve(process.argv[2]), out = path.join(__dirname, '../../docs/img')
const one = async (lang) => {
  const T = (pl, en) => (lang === 'pl' ? pl : en), home = path.join(root, lang, 'home'), work = path.join(root, lang, T('Moje programy', 'My programs'))
  for (const d of [home, work]) fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(home + '/settings.json', JSON.stringify({ lang, theme: 'light', workFolder: work, tourDone: true, startScreen: 'ask' }))
  const [sum, list] = [T('suma', 'sum'), T('liczby', 'numbers')]
  const w = (n, t) => { fs.writeFileSync(path.join(work, n), t); return path.join(work, n) }
  const main = w(T('suma.cpp', 'sum.cpp'), `#include <iostream>\n#include <vector>\n\nusing namespace std;\n\nint ${sum}(const vector<int>& ${list})\n{\n    int ${T('wynik', 'result')} = 0;\n    for (int x : ${list})\n        ${T('wynik', 'result')} += x;\n    return ${T('wynik', 'result')};\n}\n\nint main()\n{\n    vector<int> ${list} = {4, 8, 15, 16, 23, 42};\n    cout << "${T('Suma', 'Sum')}: " << ${sum}(${list}) << endl;\n    return 0;\n}\n`)
  const bad = w(T('blad.cpp', 'mistake.cpp'), `#include <iostream>\n\nusing namespace std;\n\nint main()\n{\n    int ${T('wiek', 'age')} = 16\n    cout << "${T('Mam', 'I am')} " << ${T('wiek', 'age')} << "${T(' lat', ' years old')}" << endl;\n    return 0;\n}\n`)
  w(T('kalkulator.cpp', 'calculator.cpp'), 'int main() {}\n')
  const app = await _electron.launch({ args: ['.', '--force-device-scale-factor=2'], env: { ...process.env, CEPLUS_USER_DATA: home } }), page = await app.firstWindow()
  const until = (f) => page.waitForFunction(f, null, { timeout: 20000 }), wait = (ms) => page.waitForTimeout(ms)
  const send = (e, c) => app.evaluate(({ BrowserWindow }, [e, c]) => BrowserWindow.getAllWindows()[0].webContents.send('event', e, c), [e, c])
  const shot = async (n) => { await page.mouse.move(2, 2); await wait(500); await page.screenshot({ path: path.join(root, `${n}-${lang}.png`) }) }
  await until(() => window.__ceplus?.state().ready && window.__ceplus.state().tools)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 800)); await wait(400)
  await page.locator('.launcher').screenshot({ path: path.join(root, `start-${lang}.png`) }); await page.keyboard.press('Escape')
  const size = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h])
  await size(1440, 900) // tall enough for the whole program above the console
  await send('openPath', main); await until(() => window.__ceplus.state().lsp === 'on'); await wait(800); await send('command', 'run.buildRun')
  await until(() => window.__ceplus.console().includes('108') && !window.__ceplus.state().running); await shot('run'); await size(1280, 800); await wait(400)
  await page.keyboard.press('ControlOrMeta+g'); await page.keyboard.type('10'); await page.keyboard.press('Enter'); await wait(300); await send('command', 'debug.breakpoint'); await send('command', 'debug.start')
  await until(() => window.__ceplus.state().debug === 'paused'); await wait(500)
  for (let i = 0; i < 4; i++) { await page.keyboard.press('F7'); await wait(500) }
  await until(() => window.__ceplus.state().debug === 'paused'); await shot('debug'); await send('command', 'run.stop'); await until(() => window.__ceplus.state().debug === 'off')
  await send('command', 'help.learn'); await wait(300); await page.locator('[data-lesson]').first().click(); await wait(900); await shot('course')
  await send('openPath', bad); await wait(500); await send('command', 'run.build'); await page.locator('.problem.error').first().waitFor(); await shot('error')
  await app.evaluate(({ app }) => app.exit(0)).catch(() => {})
}
Promise.all(['pl', 'en'].map(one)).then(() => console.log('ok', out), (e) => { console.error(e); process.exit(1) })
