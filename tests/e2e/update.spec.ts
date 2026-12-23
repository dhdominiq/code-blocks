import { test } from '@playwright/test'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

test('an older copy updates itself and starts again; a damaged download changes nothing', async ({}, info) => {
  test.setTimeout(600000)
  const { stdout } = await promisify(execFile)(process.execPath, ['scripts/check-update.mjs', info.outputPath('Zażółć')], { env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1' } })
    .catch((e) => { throw new Error(`${e.stdout}\n${e.stderr}`) })
  console.log(stdout)
})
