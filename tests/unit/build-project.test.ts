import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { build, compileCommand } from '../../src/main/build'
import * as cbp from '../../src/main/cbp'
import { toolEnv } from '../../src/main/toolchain'
import type { BuildRequest } from '../../src/shared/types'
import { clearLog, ctx, dir, log, write } from './harness'

const pause = () => new Promise((r) => setTimeout(r, 30))

describe('building projects', () => {
  it('builds incrementally, both targets, and cleans', async () => {
    write('Proj/main.cpp', '#include "a/licz.h"\n#include <iostream>\nint main(int c,char**v){std::cout<<licz(20)<<(c>1?v[1]:"")<<"\\n";}\n')
    write('Proj/a/licz.h', '#pragma once\nint licz(int);\n')
    write('Proj/a/licz.cpp', '#include "licz.h"\nint licz(int x){return x+1;}\n')
    const xml = cbp.changeProject(cbp.newProjectXml('Proj', ['main.cpp', 'a/licz.cpp', 'a/licz.h']), 'Debug', { args: '"x y"' })
    const file = write('Proj/Proj.cbp', xml)
    const p = cbp.readProject(xml, file)
    const go = (mode: BuildRequest['mode'], target = 'Debug') => {
      clearLog()
      return build({ kind: 'project', path: file, target, mode }, p, ctx)
    }
    const compiled = () => (log.match(/ -c /g) || []).length
    const output = (exe: string, args: string[] = []) => execFileSync(exe, args, { env: toolEnv(ctx.tools) }).toString().trim()
    const a = await go('build')
    expect(a.ok, log).toBe(true)
    expect(path.relative(dir, a.exe!).replace(/\\/g, '/')).toMatch(/^Proj\/bin\/Debug\/Proj(\.exe)?$/)
    expect(a.args).toEqual(['x y'])
    expect(output(a.exe!, a.args)).toBe('21x y')
    await go('build')
    expect(log).toContain('up to date')
    await pause()
    write('Proj/a/licz.h', '#pragma once\nint licz(int); // changed\n')
    await go('build')
    expect(compiled()).toBe(2)
    await pause()
    write('Proj/a/licz.cpp', '#include "licz.h"\nint licz(int x){return x+2;}\n')
    const b = await go('build')
    expect(compiled()).toBe(1)
    expect(output(b.exe!)).toBe('22')
    expect((await go('build', 'Release')).ok, log).toBe(true)
    await go('clean')
    expect(fs.existsSync(b.exe!)).toBe(false)
  })
  it('produces compile commands', () => {
    const cmd = compileCommand(ctx, path.join(dir, 'x.h'), null, '')
    expect(cmd).toContain('c++-header')
    expect(cmd).toContain('-std=gnu++17')
  })
})
