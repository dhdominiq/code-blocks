import '@fontsource/jetbrains-mono/400.css'
import { buildMenus } from './commands'
import '@fontsource/jetbrains-mono/400-italic.css'
import '@fontsource/jetbrains-mono/700.css'
import { createRoot } from 'react-dom/client'
import { on, platform } from './api'
import { App } from './App'
import { installKeys, installMenu } from './commands'
import * as con from './console'
import * as ed from './editor'
import { useApp } from './store'
import './styles.css'

document.documentElement.dataset.os = platform
installKeys()
installMenu((f) => on('command', f))
// Read-only window into the app for the end-to-end tests.
Object.assign(window, { __ceplus: { state: useApp.getState, console: con.text, text: () => ed.editor?.getValue() ?? '', menus: () => buildMenus(useApp.getState()), line: (n: number) => ed.goTo(n), type: (s: string) => ed.editor?.trigger('keyboard', 'type', { text: s }) } })
createRoot(document.getElementById('root')!).render(<App />)
