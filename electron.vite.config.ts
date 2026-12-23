import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  main: { build: { rollupOptions: { external: ['node-pty', 'original-fs'] } } },
  preload: { build: { rollupOptions: { output: { format: 'cjs', entryFileNames: 'index.cjs' } } } },
  renderer: { plugins: [react()], define: { __VERSION__: JSON.stringify(pkg.version) }, build: { chunkSizeWarningLimit: 6000 } }
})
