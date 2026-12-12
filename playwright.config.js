import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 60000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:8080',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'python3 -m http.server 8080',
    url: 'http://localhost:8080',
    reuseExistingServer: true,
    timeout: 10000,
  },
  projects: [
    {
      name: 'ipad-webkit',
      testMatch: /(?:ipad|action)\.spec\.js/,
      use: { ...devices['iPad Pro 11'], browserName: 'webkit' },
    },
    {
      name: 'ipad-chrome',
      testMatch: /(?:ipad|action)\.spec\.js/,
      use: { ...devices['iPad Pro 11'], browserName: 'chromium', channel: 'chrome' },
    },
    {
      name: 'chromium',
      testIgnore: /ipad\.spec\.js/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
