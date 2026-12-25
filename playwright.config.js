import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    browserName: 'chromium',
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node e2e/start-app.js',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      ACCOUNTABLE_DB_PATH: resolve('data', `e2e-${process.pid}.db`),
      ACCOUNTABLE_API_PORT: '8767',
      UV_CACHE_DIR: resolve('.uv-cache'),
    },
  },
});
