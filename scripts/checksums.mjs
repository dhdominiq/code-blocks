// Runs after packaging. The program compares its download with this file before it installs a new version.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export default ({ artifactPaths }) => artifactPaths.filter((f) => /\.(dmg|exe|AppImage)$/.test(f)).map((f) => {
  fs.writeFileSync(`${f}.sha256`, `${createHash('sha256').update(fs.readFileSync(f)).digest('hex')}  ${path.basename(f)}\n`)
  return `${f}.sha256`
})
