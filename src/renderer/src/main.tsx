import '@fontsource-variable/figtree/index.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/400-italic.css'
import '@fontsource/jetbrains-mono/700.css'
import { createRoot } from 'react-dom/client'
import { on } from './api'
import { App } from './App'
import { installKeys, installMenu } from './commands'
import * as con from './console'
import * as ed from './editor'
import { useApp } from './store'
import './styles.css'

installKeys()
installMenu((f) => on('command', f))
// Read-only window into the app for the end-to-end tests.
Object.assign(window, { __blocks: { state: useApp.getState, console: con.text, text: () => ed.editor?.getValue() ?? '', type: (s: string) => ed.editor?.trigger('keyboard', 'type', { text: s }) } })
createRoot(document.getElementById('root')!).render(<App />)
