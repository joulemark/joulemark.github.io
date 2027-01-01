import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/coverage.ts',
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4330' },
  webServer: {
    command: 'node tests/e2e/serve.ts',
    url: 'http://127.0.0.1:4330',
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'mobile', use: devices['Pixel 7'] },
  ],
});
