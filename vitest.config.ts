import path from 'node:path'
import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 30000, hookTimeout: 30000, teardownTimeout: 3000, pool: "forks" },
  resolve: { alias: { electron: path.resolve('tests/unit/electron-stub.ts') } }
})
