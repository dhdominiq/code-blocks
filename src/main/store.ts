import { app } from 'electron'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DEFAULT_SETTINGS, type Session, type Settings } from '../shared/types'

const EMPTY: Session = {
  folder: null, files: [], active: null, projects: [], activeProject: null, target: {}, recent: [], breakpoints: {}, bookmarks: {}, watches: []
}

function load<T extends object>(name: string, fallback: T): T {
  try {
    const data = JSON.parse(readFileSync(path.join(app.getPath('userData'), name), 'utf8'))
    const out = { ...fallback }
    // Keep only known keys of the expected type, so a damaged file cannot break the start.
    for (const k of Object.keys(fallback) as (keyof T)[]) {
      const f = fallback[k]
      if (data[k] !== undefined && (f === null || (typeof data[k] === typeof f && Array.isArray(data[k]) === Array.isArray(f)))) out[k] = data[k]
    }
    return out
  } catch {
    return { ...fallback }
  }
}
function save(name: string, data: object) {
  const file = path.join(app.getPath('userData'), name)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file + '.tmp', JSON.stringify(data, null, 1))
  renameSync(file + '.tmp', file)
}

/** The program was first called Blocks. Its settings, session and course progress are taken over once. */
export function takeOver(now: string, old: string) {
  if (!old || existsSync(path.join(now, 'settings.json')) || existsSync(path.join(now, 'session.json'))) return
  for (const f of ['settings.json', 'session.json']) {
    if (!existsSync(path.join(old, f))) continue
    mkdirSync(now, { recursive: true })
    copyFileSync(path.join(old, f), path.join(now, f))
  }
}

let settings: Settings | null = null
export function getSettings(): Settings {
  settings ??= load('settings.json', {
    ...DEFAULT_SETTINGS,
    lang: app.getLocale().toLowerCase().startsWith('pl') ? 'pl' : 'en',
    workFolder: path.join(app.getPath('documents'), 'CePlus')
  })
  return settings
}
export function setSettings(patch: Partial<Settings>): Settings {
  settings = { ...getSettings(), ...patch }
  save('settings.json', settings)
  return settings
}

export const getSession = () => load('session.json', EMPTY)
export const setSession = (s: Session) => save('session.json', s)
