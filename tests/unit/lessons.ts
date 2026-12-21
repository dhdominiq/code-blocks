import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { build } from '../../src/main/build'
import * as cbp from '../../src/main/cbp'
import { runTest } from '../../src/main/run'
import { LESSONS, lessonText } from '../../src/shared/lessons'
import { clearLog, ctx, dir, log, single, write } from './harness'

export const checkLessons = (lang: 'pl' | 'en') => describe('lessons', () => {
  it('have unique names and complete texts', () => {
    for (const k of ['id', 'name'] as const) expect(new Set(LESSONS.map((l) => l[k])).size).toBe(LESSONS.length)
    for (const l of LESSONS) for (const x of [l.title, l.intro, l.task, l.hint]) expect(x.every((y) => y.trim().length > 3), l.id).toBe(true)
  })
    it(`${lang}: the starting code builds without warnings but does not pass; the solution does`, async () => {
      for (const l of LESSONS) {
        for (const solved of [false, true]) {
          const x = lessonText(l, lang, solved)
          expect(x.files.map((f) => f.text).join(), l.id).not.toContain('/*TASK*/')
          const root = `${lang}-${solved}/${x.project ? l.name + '/' : ''}`
          for (const f of [...x.files, ...(l.data ?? [])]) write(root + f.name, f.text)
          clearLog()
          let r
          if (x.project) {
            const file = write(`${root}${l.name}.cbp`, cbp.newProjectXml(l.name, x.files.map((f) => f.name)))
            r = await build({ kind: 'project', path: file, target: 'Debug', mode: 'build' }, cbp.readProject(cbp.newProjectXml(l.name, x.files.map((f) => f.name)), file), ctx)
          } else r = await single(path.join(dir, root, x.files[0].name))
          expect(r.ok, l.id + log).toBe(true)
          expect(r.diagnostics, l.id).toEqual([])
          const got = []
          for (const t of x.tests) got.push((await runTest(r.exe!, [], r.cwd, ctx.tools, t.input, t.expected)).status)
          expect(got.every((s) => s === 'pass'), `${l.id} solved=${solved}: ${got}`).toBe(solved)
        }
      }
    }, 240000)
})
