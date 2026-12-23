// node-pty 1.1.0 publishes its macOS helper without the execute bit.
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync } from 'node:fs'
for (const arch of ['arm64', 'x64']) {
  const f = `node_modules/node-pty/prebuilds/darwin-${arch}/spawn-helper`
  if (existsSync(f)) chmodSync(f, 0o755)
}
// Electron unpacks itself on its first start; several tests starting at once would damage it.
execFileSync(process.execPath, ['node_modules/electron/install.js'], { stdio: 'inherit' })
