// node-pty 1.1.0 publishes its macOS helper without the execute bit.
import { chmodSync, existsSync } from 'node:fs'
for (const arch of ['arm64', 'x64']) {
  const f = `node_modules/node-pty/prebuilds/darwin-${arch}/spawn-helper`
  if (existsSync(f)) chmodSync(f, 0o755)
}
