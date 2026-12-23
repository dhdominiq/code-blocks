import { defineConfig } from '@playwright/test'

const all = { name: 'program', testIgnore: '**/update.spec.ts' }
// Installs and replaces a finished program, so it runs alone, after the others, and only on the building machines.
const update = { name: 'update', testMatch: '**/update.spec.ts', dependencies: ['program'] }
export default defineConfig({ testDir: 'tests/e2e', timeout: 60000, expect: { timeout: 15000 }, workers: process.env.CI ? 2 : 4, fullyParallel: true, reporter: 'list', retries: 0, projects: process.env.CI && process.env.CEPLUS_APP ? [all, update] : [all] })
