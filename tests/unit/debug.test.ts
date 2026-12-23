import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { DapDebugger } from '../../src/main/debug/dap'
import { GdbDebugger } from '../../src/main/debug/gdb'
import type { DebugHost } from '../../src/main/debug/types'
import { toolEnv } from '../../src/main/toolchain'
import type { DebugEvent } from '../../src/shared/types'
import { ctx, dir, log, single, write } from './harness'

const make = (host: DebugHost) => (ctx.tools.debugger!.kind === 'gdb' ? new GdbDebugger(host) : new DapDebugger(host))

describe('debugging', () => {
  it('stops, shows values, steps and finishes', async () => {
    expect(ctx.tools.debugger, 'a debugger must be installed').not.toBeNull()
    const f = write('dbg.cpp', [
      '#include <iostream>', '#include <vector>', '#include <string>', 'struct P { int x; double y; };',
      'int kwadrat(int n, const std::vector<int>& lista, const std::string& tekst, const P& punkt) {', '  int w = n * n;', '  return w;', '}',
      'int main() {', '  std::vector<int> v = {1, 2, 3};', '  std::string s = "abc";', '  P p = {4, 1.5};', '  int suma = 0;',
      '  for (int i = 0; i < 3; i++) {', '    suma += kwadrat(v[i], v, s, p);', '  }', '  int z = 0; std::cin >> z;', '  std::cout << "wynik " << suma + p.x + z << s << std::endl;', '  return 5;', '}', ''
    ].join('\n'))
    const b = await single(f)
    expect(b.ok, log).toBe(true)
    const events: DebugEvent[] = []
    let wake: (() => void) | null = null
    let out = ''
    let input: (s: string) => void = () => {}
    const d = make({
      tools: ctx.tools, env: toolEnv(ctx.tools) as Record<string, string>,
      emit: (e) => { events.push(e); wake?.() },
      output: (s) => (out += s), onInput: (fn) => (input = fn), onResize: () => {}
    })
    const until = async <T extends DebugEvent['type']>(type: T) => {
      const limit = Date.now() + 12000
      for (;;) {
        const i = events.findIndex((e) => e.type === type || e.type === 'ended')
        if (i >= 0) {
          const e = events[i]
          events.splice(0, i + 1)
          expect(e.type, out).toBe(type)
          return e as Extract<DebugEvent, { type: T }>
        }
        if (Date.now() > limit) throw new Error(`no ${type}; output: ${out}`)
        await new Promise<void>((r) => { wake = r; setTimeout(r, 300) })
      }
    }
    await d.start({ exe: b.exe!, args: [], cwd: dir, breakpoints: { [f]: [{ line: 15, condition: 'i == 1' }] }, cols: 80, rows: 24 })
    let s = await until('stopped')
    expect(s.frames[0]).toMatchObject({ line: 15, name: 'main' })
    expect(path.relative(f, s.frames[0].file!)).toBe('')
    const vars = await d.variables(s.frames[0].id)
    const by = Object.fromEntries(vars.map((v) => [v.name, v]))
    expect(by.i.value).toBe('1')
    expect(by.suma.value).toBe('1')
    expect(by.s.value).toBe('"abc"')
    expect((await d.children(by.v.ref)).filter((c) => /\d/.test(c.name)).map((c) => c.value)).toEqual(['1', '2', '3'])
    expect((await d.children(by.p.ref)).map((c) => [c.name, c.value])).toEqual([['x', '4'], ['y', '1.5']])
    expect((await d.evaluate('suma + 10', s.frames[0].id)).value).toBe('11')
    await expect(d.evaluate('nothing_here', s.frames[0].id)).rejects.toThrow()

    await d.action('stepIn')
    s = await until('stopped')
    expect(s.frames[0].name).toContain('kwadrat')
    expect(s.frames[1].line).toBe(15)
    // What a function gets by reference reads like the variable itself, not like an address.
    const inside = Object.fromEntries((await d.variables(s.frames[0].id)).map((v) => [v.name, v]))
    expect(inside.lista.value).toBe(by.v.value)
    expect((await d.children(inside.lista.ref)).filter((c) => /\d/.test(c.name)).map((c) => c.value)).toEqual(['1', '2', '3'])
    expect(inside.tekst.value).toBe('"abc"')
    expect(inside.punkt.value).toBe(by.p.value)
    await d.action('stepOut')
    s = await until('stopped')
    expect(s.frames[0].name).toBe('main')
    await d.setBreakpoints(f, [])
    await d.runTo(f, 17)
    s = await until('stopped')
    expect(s.frames[0].line).toBe(17)
    await d.setBreakpoints(f, [{ line: 18 }])
    await d.action('continue')
    if (process.platform === 'win32') return d.stop()
    await new Promise((r) => setTimeout(r, 400))
    input('100\n')
    s = await until('stopped')
    expect(s.frames[0].line).toBe(18)
    await d.action('next')
    await until('stopped')
    // Program output and debugger events travel separately, so the text may arrive a moment later.
    await vi.waitFor(() => expect(out).toContain('wynik 118abc'), 2000)
    await d.action('continue')
    expect((await until('ended')).code).toBe(5)
  })
  it('reports a crash with its line', async () => {
    const b = await single(write('crash.cpp', '#include <cstdlib>\nint main() {\n  int *volatile p = nullptr;\n  *p = 5;\n  return 0;\n}\n'))
    const got = await new Promise<DebugEvent>((done, fail) => {
      const d = make({
        tools: ctx.tools, env: toolEnv(ctx.tools) as Record<string, string>, output: () => {}, onInput: () => {}, onResize: () => {},
        emit: (e) => {
          if (e.type === 'stopped' && e.signal) {
            done(e)
            setTimeout(() => d.stop(), 0)
          } else if (e.type === 'stopped') void d.action('continue')
          else if (e.type === 'ended') fail(new Error('ended'))
        }
      })
      d.start({ exe: b.exe!, args: [], cwd: dir, breakpoints: {}, cols: 80, rows: 24 }).catch(fail)
    })
    expect(got.type === 'stopped' && got.frames.find((x) => x.file)!.line).toBe(4)
  })
  it('stops in a folder reached through a link', async () => {
    fs.mkdirSync(path.join(dir, 'prawdziwy'))
    const link = path.join(dir, 'skrot')
    fs.symlinkSync(path.join(dir, 'prawdziwy'), link, 'junction')
    const f = write('skrot/a.cpp', 'int main() {\n  int x = 1;\n  x++;\n  return x - 2;\n}\n')
    const b = await single(f)
    const got = await new Promise<DebugEvent>((done, fail) => {
      const d = make({
        tools: ctx.tools, env: toolEnv(ctx.tools) as Record<string, string>, output: () => {}, onInput: () => {}, onResize: () => {},
        emit: (e) => {
          if (e.type === 'ended') fail(new Error('did not stop'))
          if (e.type !== 'stopped') return
          done(e)
          setTimeout(() => d.stop(), 0)
        }
      })
      d.start({ exe: b.exe!, args: [], cwd: link, breakpoints: { [f]: [{ line: 3 }] }, cols: 80, rows: 24 }).catch(fail)
    })
    const at = got.type === 'stopped' ? got.frames[0] : null
    expect(at?.line).toBe(3)
    // The same path the file is open under, or a second tab would appear.
    expect(path.relative(f, at!.file!)).toBe('')
  })
})
