import { test } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

test('an older copy updates itself and starts again; a damaged download changes nothing', async () => {
  test.skip(process.platform === 'win32', 'one-click update is not offered on Windows yet')
  test.setTimeout(600000)
  // A short path: Windows allows 260 characters, and the compiler has files with names of 146.
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'Żółć-')))
  const { stdout } = await promisify(execFile)(process.execPath, ['scripts/check-update.mjs', dir], { env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1' } })
    .catch((e) => { throw new Error(`${e.stdout}\n${e.stderr}`) })
  console.log(stdout)
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
})
