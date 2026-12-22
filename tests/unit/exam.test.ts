import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { runTest } from '../../src/main/run'
import { EXAM, examText, maxPoints, readAnswers, score } from '../../src/shared/exam'
import { clearLog, ctx, dir, log, single, write } from './harness'

describe('exam tasks', () => {
  it('have ten points each, and exactly one right answer where they promise one', () => {
    for (const t of EXAM) {
      expect(maxPoints(t), t.id).toBe(10)
      expect(examText(t, 'pl').answers.every((a) => a && a !== '0' && a !== '-Infinity'), t.id).toBe(true)
      expect(new Set(t.make()).size, t.id).toBeGreaterThan(100)
    }
    const runs = EXAM.find((t) => t.id === 'words')!.make().map((w) => Math.max(...[...w.matchAll(/(.)\1*/g)].map((m) => m[0].length))).sort((a, b) => b - a)
    expect(runs[0]).toBeGreaterThan(runs[1])
    const cipher = EXAM.find((t) => t.id === 'cipher')!
    const n = new Map<string, number>()
    for (const l of cipher.make()) {
      const [w, k] = l.split(' ')
      const plain = [...w].map((c) => String.fromCharCode(65 + ((c.charCodeAt(0) - 65 + 78 * 26 - +k) % 26))).join('')
      n.set(plain, (n.get(plain) ?? 0) + 1)
    }
    const top = [...n.values()].sort((a, b) => b - a)
    expect(top[0]).toBeGreaterThan(top[1])
  })

  it('answers are read from the results file in any tidy form', () => {
    expect(readAnswers('1. 12\n2.\n  ALA  \n\n3) 4 5\r\n', 3)).toEqual(['12', 'ALA', '4 5'])
    expect(readAnswers('3. 7\n1. 1.5\n', 3)).toEqual(['1.5', '', '7'])
    expect(readAnswers('', 2)).toEqual(['', ''])
  })

  for (const lang of ['pl', 'en'] as const) it(`${lang}: a C++ program gives the same answers, and the empty start scores nothing`, async () => {
    await Promise.all(EXAM.map(async (t) => {
      const x = examText(t, lang)
      for (const [what, code, data] of [['full', x.solution, x.data], ['sample', x.solution, x.sample], ['start', x.start, x.data]] as const) {
        const root = `${lang}/${t.name[0]}-${what}`
        write(`${root}/${x.dataFile}`, data)
        clearLog()
        const r = await single(write(`${root}/a.cpp`, code))
        expect(r.ok, t.id + log).toBe(true)
        expect(r.diagnostics, t.id).toEqual([])
        await runTest(r.exe!, [], r.cwd, ctx.tools, '', '')
        const got = readAnswers(fs.readFileSync(path.join(dir, root, x.result), 'utf8'), 3)
        if (what === 'start') expect(score(t, got)).toEqual([0, 0, 0])
        else expect(got, `${t.id} ${what}`).toEqual(what === 'full' ? x.answers : x.sampleAnswers)
      }
    }))
  }, 120000)
})
