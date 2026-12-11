import { defineConfig, devices } from '@playwright/test'

const apiUrl = 'http://127.0.0.1:3010'
const frontendUrl = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: frontendUrl,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      command: 'npm run start',
      cwd: '../backend',
      url: `${apiUrl}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        PORT: '3010',
        CORS_ORIGIN: frontendUrl,
      },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
      cwd: '.',
      url: frontendUrl,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        VITE_API_URL: `${apiUrl}/api`,
      },
    },
  ],
})