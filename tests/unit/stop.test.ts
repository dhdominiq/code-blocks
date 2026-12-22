import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import type { Toolchain } from '../../src/shared/types'

const terms = vi.hoisted(() => [] as { kill: ReturnType<typeof vi.fn>; resize: ReturnType<typeof vi.fn>; exit(): void }[])
vi.mock('node-pty', () => ({
  spawn: () => {
    let exit = (_: object) => {}
    const t = { pid: -1, kill: vi.fn(), resize: vi.fn(), write: vi.fn(), pause() {}, resume() {}, onData() {}, onExit: (f: typeof exit) => void (exit = f), exit: () => exit({ exitCode: 1 }) }
    terms.push(t)
    return t
  }
}))
vi.mock('../../src/main/toolchain', () => ({ toolEnv: () => ({}) }))

const real = process.platform
beforeAll(() => { Object.defineProperty(process, 'platform', { value: 'win32' }) })
afterAll(() => { Object.defineProperty(process, 'platform', { value: real }) })

test('on Windows a program is stopped once, however often Stop is pressed', async () => {
  const run = await import('../../src/main/run')
  const start = () => run.startProgram({ exe: 'a.exe', args: [], cwd: '.', cols: 80, rows: 24, tools: {} as Toolchain }, () => {}, () => {})
  start()
  run.runResize(90, 30)
  run.stopProgram()
  run.stopProgram()
  run.runResize(100, 30)
  start() // starting again also stops the previous program
  expect(terms[0].kill).toHaveBeenCalledTimes(1)
  expect(terms[0].resize).toHaveBeenCalledTimes(1)
  // The late end of the first program does not touch the second one.
  terms[0].exit()
  expect(run.isRunning()).toBe(true)
  run.stopProgram()
  expect(terms[1].kill).toHaveBeenCalledTimes(1)
  terms[1].exit()
  expect(run.isRunning()).toBe(false)
})
