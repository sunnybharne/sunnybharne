import { defineConfig } from '@playwright/test';

// Not 4321: that is Astro's default, and other sites are previewed there.
const url = 'http://127.0.0.1:4331';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL: url,
    channel: 'chromium',
  },
  webServer: {
    command: 'python3 -m http.server 4331 --bind 127.0.0.1 --directory out',
    url,
  },
});
