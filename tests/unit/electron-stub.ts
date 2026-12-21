import os from 'node:os'
export const app = { isPackaged: false, getAppPath: () => process.cwd(), getPath: () => os.tmpdir(), getLocale: () => 'en' }
