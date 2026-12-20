import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CI,
);

const MOCK_API_PORT = 18080;
const FRONTEND_PORT = 4322;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: 1,
  reporter: isCI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${FRONTEND_PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node tests/e2e/mock-api.mjs',
      url: `http://127.0.0.1:${MOCK_API_PORT}/health`,
      reuseExistingServer: false,
      env: {
        MOCK_API_PORT: String(MOCK_API_PORT),
      },
    },
    {
      command: `npx astro dev --port ${FRONTEND_PORT} --host 127.0.0.1`,
      url: `http://127.0.0.1:${FRONTEND_PORT}/`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ASTRO_TELEMETRY_DISABLED: '1',
        PLAYWRIGHT_TEST: '1',
        VITE_API_URL: `http://127.0.0.1:${MOCK_API_PORT}`,
        VITE_MAPTILER_KEY: '',
        VITE_MAPTILER_API_KEY: '',
      },
    },
  ],
});
