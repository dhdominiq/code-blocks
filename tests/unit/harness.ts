import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, expect } from 'vitest'
import { build, type Context } from '../../src/main/build'
import { runAck, runInput, startProgram } from '../../src/main/run'
import { findToolchain } from '../../src/main/toolchain'
import { DEFAULT_SETTINGS, type BuildRequest, type ProgramExit } from '../../src/shared/types'

export let dir = ''
export let ctx: Context
export let log = ''
export const clearLog = () => (log = '')
export const write = (name: string, text: string) => {
  const f = path.join(dir, name)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, text)
  return f
}
export const single = (p: string, mode: BuildRequest['mode'] = 'build') => build({ kind: 'file', path: p, mode }, null, ctx)

beforeAll(async () => {
  // Spaces and Polish letters on purpose: typical for school accounts.
  dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'Zażółć gęślą ')))
  const tools = await findToolchain('')
  expect(tools.ok).toBe(true)
  ctx = { settings: { ...DEFAULT_SETTINGS }, tools, log: (l) => (log += l.map((x) => x.text).join('\n') + '\n') }
})
afterAll(async () => {
  // Fails when a program or a debugger is left running: Windows does not let go of its folder then.
  for (let i = 0; ; i++) {
    try {
      return fs.rmSync(dir, { recursive: true, force: true })
    } catch (e) {
      if (i > 40) throw e
      await new Promise((r) => setTimeout(r, 250))
    }
  }
})

export function execute(exe: string, input = '', args: string[] = []): Promise<{ out: string; exit: ProgramExit }> {
  return new Promise((done) => {
    let out = ''
    startProgram({ exe, args, cwd: dir, cols: 80, rows: 24, tools: ctx.tools }, (s) => { out += s; runAck(s.length) }, (exit) => done({ out, exit }))
    if (input) setTimeout(() => runInput(input), 500)
  })
}
