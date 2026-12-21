import path from 'node:path'
import { app } from 'electron'

/** Folder with bundled tools: vendor/<platform>-<arch> in development, resources/ in a packaged app. */
export const bundled = (...p: string[]) =>
  app.isPackaged ? path.join(process.resourcesPath, ...p) : path.join(app.getAppPath(), 'vendor', `${process.platform}-${process.arch}`, ...p)

export const shipped = (...p: string[]) =>
  app.isPackaged ? path.join(process.resourcesPath, ...p) : path.join(app.getAppPath(), 'resources', ...p)

export const exeName = (n: string) => (process.platform === 'win32' ? `${n}.exe` : n)
