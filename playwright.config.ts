import { defineConfig, devices } from '@playwright/test';

// Dedicated ports so the tests never collide with a developer's running server.
const DEMO = 'http://127.0.0.1:5373';
const REAL = 'http://127.0.0.1:5372';

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 3,
  reporter: [['list']],
  use: { trace: 'retain-on-failure' },
  projects: [
    {
      name: 'demo',
      testMatch: /demo\..*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: DEMO },
    },
    {
      name: 'demo-mobile',
      testMatch: /demo\.journey\.spec\.ts/,
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, baseURL: DEMO },
    },
    {
      // Needs the local Supabase stack (npm run db:start) and .env.local.
      // Run on its own (npm run test:e2e:real): the local auth container times out when it
      // competes for CPU with the on-device OCR tests.
      name: 'supabase',
      testMatch: /supabase\..*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: REAL },
      // The local Docker database can take seconds to commit on a busy disk.
      expect: { timeout: 30_000 },
      timeout: 180_000,
    },
  ],
  webServer: [
    {
      // Production builds are served, so the tests exercise what would be deployed.
      command: 'npx vite build --mode demo --outDir dist-demo && node scripts/serve.mjs dist-demo 5373',
      url: DEMO,
      reuseExistingServer: true,
      timeout: 240_000,
    },
    {
      command: 'npx vite build --outDir dist-real && node scripts/serve.mjs dist-real 5372',
      url: REAL,
      reuseExistingServer: true,
      timeout: 240_000,
    },
  ],
});
