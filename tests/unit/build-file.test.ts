import { describe, expect, it } from 'vitest'
import { fileExe } from '../../src/main/build'
import { runTest, startProgram, stopProgram } from '../../src/main/run'
import { ctx, dir, execute, log, single, write } from './harness'

describe('building single files', () => {
  it('compiles, runs and reads the keyboard', async () => {
    const f = write('sumą liczb.cpp', '#include <bits/stdc++.h>\nusing namespace std;\nint main(){int a,b;cin>>a>>b;cout<<"Zażółć "<<a+b<<endl;return 7;}\n')
    const r = await single(f)
    expect(log).toContain('sumą liczb.cpp')
    expect(r, log).toMatchObject({ ok: true, exe: fileExe(f), diagnostics: [], runnable: true })
    const { out, exit } = await execute(r.exe!, '2 3\r')
    expect(out).toContain('Zażółć 5')
    expect(exit.code).toBe(7)
  })
  it('compiles C', async () => {
    const r = await single(write('c.c', '#include <stdio.h>\n#include <math.h>\nint main(void){volatile double x=2;printf("%.3f\\n",sqrt(x));return 0;}\n'))
    expect(r.ok, log).toBe(true)
    expect(await runTest(r.exe!, [], dir, ctx.tools, '', '1.414')).toMatchObject({ status: 'pass', code: 0 })
  })
  it('reports errors and warnings with positions', async () => {
    const f = write('bad.cpp', '#include <iostream>\nint main(){\n  int x = 5\n  return y;\n}\n')
    const r = await single(f)
    expect(r.ok).toBe(false)
    expect(r.diagnostics[0]).toMatchObject({ file: f, severity: 'error' })
    expect([3, 4]).toContain(r.diagnostics[0].line)
    const w = write('warn.cpp', 'int main(){\n  int unused_one = 1;\n  return 0;\n}\n')
    const first = await single(w)
    const second = await single(w)
    expect(first.diagnostics[0]).toMatchObject({ severity: 'warning', line: 2 })
    expect(second.diagnostics).toEqual(first.diagnostics)
  })
  it('reports a missing main', async () => {
    const r = await single(write('nomain.cpp', 'int f(){return 1;}\n'))
    expect(r.ok).toBe(false)
    expect(r.diagnostics.some((d) => /undefined reference to .*(main|WinMain)/i.test(d.message)), log).toBe(true)
  })
  it('judges tests', async () => {
    const r = await single(write('loop.cpp', '#include <iostream>\nint main(){int n;std::cin>>n;if(n==0)for(;;){volatile int x=0;(void)x;}if(n==1)return 3;std::cout<<n*2<<"  \\n";}\n'))
    const t = (i: string, e: string) => runTest(r.exe!, [], dir, ctx.tools, i, e, 1500)
    expect((await t('4', '8')).status).toBe('pass')
    expect((await t('4', '9')).status).toBe('fail')
    expect((await t('0', '')).status).toBe('timeout')
    expect((await t('1', '')).status).toBe('crash')
  })
  it('survives a flood of output and can be stopped', async () => {
    const r = await single(write('flood.cpp', '#include <cstdio>\nint main(){for(;;)puts("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");}\n'))
    let size = 0
    await new Promise<void>((done) => {
      startProgram({ exe: r.exe!, args: [], cwd: dir, cols: 80, rows: 24, tools: ctx.tools }, (s) => {
        // Counted from the first output: a new program may take a while to start on a busy computer.
        if (!size) setTimeout(stopProgram, 1200)
        size += s.length
      }, () => done())
    })
    expect(size).toBeGreaterThan(1000)
    expect(size).toBeLessThan(5_000_000)
  })
})
