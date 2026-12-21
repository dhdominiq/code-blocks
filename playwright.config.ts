import { defineConfig } from '@playwright/test'
export default defineConfig({ testDir: 'tests/e2e', timeout: 60000, expect: { timeout: 15000 }, workers: process.env.CI ? 2 : 4, fullyParallel: true, reporter: 'list', retries: 0 })
