declare module '*.css'
declare module 'monaco-editor/features/register.all'
declare module 'monaco-editor/editor/contrib/semanticTokens/browser/documentSemanticTokens'
declare module 'monaco-editor/languages/definitions/cpp/register'
interface Window {
  blocks: {
    platform: string
    call(name: string, args: unknown[]): Promise<unknown>
    onEvent(fn: (event: string, data: unknown) => void): void
    pathOf(f: File): string
  }
}
