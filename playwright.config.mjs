// @ts-check
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  testMatch: '**/*.spec.mjs',
  reporter: 'line',
  use: { browserName: 'chromium' },
});
