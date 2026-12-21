import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import * as cbp from '../../src/main/cbp'

const dir = 'tests/fixtures'
const real = fs.readdirSync(dir).filter((f) => f.endsWith('.cbp'))
const squash = (s: string) => s.replace(/\r/g, '').replace(/\s+/g, ' ').replace(/ ?\/>/g, '/>').replace(/='([^'"]*)'/g, '="$1"').trim()

describe('project files', () => {
  const xml = cbp.newProjectXml('Zadanie & 1', ['main.cpp', 'util.c'])
  it('creates the wizard layout', () => {
    const p = cbp.readProject(xml, '/w/Zadanie/Zadanie.cbp')
    expect(p.title).toBe('Zadanie & 1')
    expect(p.targets.map((t) => t.name)).toEqual(['Debug', 'Release'])
    expect(p.targets[0]).toMatchObject({ output: 'bin/Debug/Zadanie & 1', objDir: 'obj/Debug/', type: 1, compiler: ['-g'] })
    expect(p.targets[1].linker).toEqual(['-s'])
    expect(p.units.map((u) => u.name)).toEqual(['main.cpp', 'util.c'])
    expect(p.units[0].path).toBe(path.resolve('/w/Zadanie/main.cpp'))
  })
  it('edits units without touching anything else', () => {
    const added = cbp.addUnit(xml, 'src\\nowy.c')
    expect(added).toContain('\t\t<Unit filename="src/nowy.c">\n\t\t\t<Option compilerVar="CC" />\n\t\t</Unit>\n')
    expect(cbp.addUnit(added, 'src/nowy.c')).toBe(added)
    expect(cbp.removeUnit(added, 'src/nowy.c')).toBe(xml)
    const ren = cbp.renameUnit(xml, 'util.c', 'util.cpp')
    expect(ren).toContain('<Unit filename="util.cpp"')
    expect(ren).not.toContain('compilerVar')
  })
  it('changes options and back', () => {
    const c = cbp.changeProject(xml, 'Debug', { standard: 'c++20', warnings: 'strict', libs: ['m'], includeDirs: ['inc'], extra: ['-DX=1'], args: 'a b', workingDir: 'data', optimize: '-O2' })
    const p = cbp.readProject(c, '/w/x.cbp')
    expect(p.compiler.sort()).toEqual(['-DX=1', '-Wall', '-Wextra', '-fexceptions', '-std=c++20'].sort())
    expect(p).toMatchObject({ libs: ['m'], includeDirs: ['inc'] })
    expect(p.targets[0]).toMatchObject({ args: 'a b', workingDir: 'data', compiler: ['-g', '-O2'] })
    expect(p.targets[1].args).toBe('')
    const back = cbp.changeProject(c, 'Debug', { standard: '', warnings: 'normal', libs: [], includeDirs: [], extra: [], args: '', workingDir: '.', optimize: '' })
    expect(cbp.readProject(back, '/w/x.cbp')).toEqual({ ...cbp.readProject(xml, '/w/x.cbp'), compiler: ['-fexceptions', '-Wall'] })
  })
  it('rejects other files', () => {
    expect(() => cbp.readProject('<a/>', '/x.cbp')).toThrow()
    expect(() => cbp.readProject('nonsense', '/x.cbp')).toThrow()
  })
})

describe('projects from the Code::Blocks sources', () => {
  it('has fixtures', () => expect(real.length).toBeGreaterThan(0))
  it.each(real)('%s round-trips', (f) => {
    const xml = fs.readFileSync(path.join(dir, f), 'utf8')
    const p = cbp.readProject(xml, path.resolve(dir, f))
    expect(p.units.length).toBeGreaterThan(0)
    expect(squash(cbp.writeXml(cbp.parseXml(xml)))).toBe(squash(xml))
  })
  it('reads a workspace', () => {
    const list = cbp.readWorkspace(fs.readFileSync(path.join(dir, 'real.workspace'), 'utf8'), path.resolve(dir, 'real.workspace'))
    expect(list.length).toBeGreaterThan(3)
    expect(list.every((p) => p.endsWith('.cbp'))).toBe(true)
  })
})
