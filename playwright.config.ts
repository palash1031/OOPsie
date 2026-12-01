import { defineConfig } from '@playwright/test';

// Runs against a production build (mode "e2e", which keeps the test hook) served
// by `vite preview` on its own port, so tests never depend on a dev server you
// happen to have open. Set E2E_PORT to run several suites side by side: each port
// gets its own build folder (and its own origin, so its own service worker), and
// --bypass-lock lets Vite run a second preview of the same project.
const port = Number(process.env.E2E_PORT ?? 5299);
const outDir = port === 5299 ? 'dist-e2e' : `dist-e2e-${port}`;
const resultsDir = port === 5299 ? 'test-results' : `test-results-${port}`;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: resultsDir,
  timeout: 60_000,
  workers: 2,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    channel: 'chrome',
    headless: true,
  },
  webServer: {
    command: `npm run snapshot && npx vite build --mode e2e --outDir ${outDir} --emptyOutDir && npx vite preview --outDir ${outDir} --port ${port} --bypass-lock`,
    url: `http://localhost:${port}/play/comms-uplink/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
