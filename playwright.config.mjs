import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4317/TanFX-Web/';

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    command: 'npm run dev -- --config tests/vite.e2e.config.ts --host 127.0.0.1 --port 4317 --strictPort',
    url: baseURL,
  },
});
