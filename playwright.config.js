import { defineConfig, devices } from '@playwright/test';

// firebase-admin reads these. With them set, the tests can only reach the local emulators.
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8180';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9199';

const VITE = '--config tests/e2e/vite.config.js';

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/setup.js',
  fullyParallel: true,
  workers: 4,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  reporter: 'list',
  use: { baseURL: 'http://localhost:4174', channel: 'chrome', screenshot: 'only-on-failure' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome', viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 } },
    { name: 'desktop', use: { viewport: { width: 1366, height: 768 } } },
  ],
  webServer: [
    {
      // Not a dependency, because Vercel would install it on every deploy. Needs Java.
      command: 'npx --yes firebase-tools@15.40.0 emulators:start --project demo-fma --config firebase.test.json',
      wait: { stdout: /All emulators ready/ },
      timeout: 180_000,
    },
    { command: `npx vite build ${VITE} && npx vite preview ${VITE}`, url: 'http://localhost:4174', timeout: 60_000 },
  ],
});
