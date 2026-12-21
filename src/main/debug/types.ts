import type { Breakpoint, DebugAction, DebugEvent, DebugStart, Toolchain, Variable } from '../../shared/types'

export interface DebugHost {
  emit(e: DebugEvent): void
  output(s: string): void
  /** Input typed by the user goes to this function while the session lives. */
  onInput(fn: (s: string) => void): void
  onResize(fn: (cols: number, rows: number) => void): void
  tools: Toolchain
  env: Record<string, string>
}

export interface Debugger {
  start(o: DebugStart): Promise<void>
  action(a: DebugAction): Promise<void>
  runTo(file: string, line: number): Promise<void>
  setBreakpoints(file: string, list: Breakpoint[]): Promise<void>
  variables(frame: number): Promise<Variable[]>
  children(ref: number): Promise<Variable[]>
  evaluate(expr: string, frame: number): Promise<Variable>
  stop(): void
}
