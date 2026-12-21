// Fails the build when an unpacked package lacks something it needs, or contains foreign files.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const [, , os, resources] = process.argv
const need = {
  win: ['mingw/bin/g++.exe', 'mingw/bin/gdb.exe', 'mingw/bin/ld.exe.manifest', 'clangd/bin/clangd.exe', 'app.asar.unpacked/node_modules/node-pty/prebuilds/win32-x64/conpty.node'],
  mac: ['clangd/bin/clangd', 'app.asar.unpacked/node_modules/node-pty/prebuilds/darwin-arm64/pty.node', 'app.asar.unpacked/node_modules/node-pty/prebuilds/darwin-arm64/spawn-helper'],
  linux: ['clangd/bin/clangd', 'app.asar.unpacked/node_modules/node-pty/build/Release/pty.node']
}[os]
const missing = [...need, 'compat/bits/stdc++.h', 'icon.png', 'app.asar'].filter((f) => !fs.existsSync(path.join(resources, f)))
const inside = execFileSync(process.execPath, ['node_modules/@electron/asar/bin/asar.js', 'list', path.join(resources, 'app.asar')], { encoding: 'utf8', maxBuffer: 1e8 })
const top = [...new Set(inside.split(/\r?\n/).map((l) => l.split(/[\\/]/)[1]).filter(Boolean))].sort()
const extra = top.filter((t) => !['LICENSE', 'node_modules', 'out', 'package.json'].includes(t))
if (missing.length || extra.length) {
  console.error('missing:', missing, 'unexpected:', extra)
  process.exit(1)
}
console.log('package is complete:', os)
