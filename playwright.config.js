import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 60000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: process.env.CI ? 2 : 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:8080',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node scripts/test-server.cjs',
    url: 'http://127.0.0.1:8080',
    reuseExistingServer: !process.env.CI,
    timeout: 10000,
  },
  projects: [
    {
      name: 'ipad-webkit',
      testMatch: /(?:ipad|action(?:-regions)?)\.spec\.js/,
      use: { ...devices['iPad Pro 11'], browserName: 'webkit' },
    },
    {
      name: 'ipad-chrome',
      testMatch: /(?:ipad|action(?:-regions)?)\.spec\.js/,
      use: { ...devices['iPad Pro 11'], browserName: 'chromium', channel: 'chrome' },
    },
    {
      name: 'chromium',
      testIgnore: /ipad\.spec\.js/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
