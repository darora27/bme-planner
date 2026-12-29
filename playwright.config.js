// Settings for the browser tests in tests/paths. Run them with: npm run test:paths
// Playwright is a tool that opens a real browser, clicks through the app like a student would, and checks what happens.
const { defineConfig } = require('@playwright/test');

const PORT = +process.env.PORT || 8123;
// Normally Playwright uses its own copy of Chromium (npx playwright install chromium).
// Set CHROME_PATH to use a Chrome that is already on the computer instead.
const chrome = process.env.CHROME_PATH;

module.exports = defineConfig({
  testDir: 'tests/paths',
  timeout: 120_000,                // drawing 3D with software is slow, so give each test room
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,     // a test.only left in by accident fails the check on GitHub
  retries: process.env.CI ? 1 : 0,  // on GitHub, try a failed test once more before calling it broken
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  outputDir: 'test-results',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1360, height: 820 },
    trace: 'retain-on-failure',       // a recording of what happened, kept only when a test fails
    screenshot: 'only-on-failure',
    ...(chrome ? {} : { channel: 'chromium' }),
    launchOptions: {
      ...(chrome ? { executablePath: chrome } : {}),
      // Draw 3D with software, so the tests give the same answer on a laptop and on GitHub, where there is no graphics card.
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
    },
  },
  // Two copies of the same small server. The first hands out the kept copy of the three record files (tests/kept.js says why), and every test
  // but one uses it. The second, one port up, hands out today's files, for tests/paths/live.spec.js.
  webServer: [
    { command: 'node tests/paths/serve.js', url: `http://127.0.0.1:${PORT}`, reuseExistingServer: !process.env.CI, env: { PORT: String(PORT), BME_KEPT: require('path').join(__dirname, 'tests', 'kept') } },
    { command: `node tests/paths/serve.js ${PORT + 1}`, url: `http://127.0.0.1:${PORT + 1}`, reuseExistingServer: !process.env.CI },
  ],
});
