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
    // As `python3 -m http.server`, with room for all the files a page asks for at once. The default of 5 drops some.
    command: `python3 -c "from http.server import *; from functools import partial; ThreadingHTTPServer.request_queue_size = 128; ThreadingHTTPServer(('127.0.0.1', 4331), partial(SimpleHTTPRequestHandler, directory='out')).serve_forever()"`,
    url,
  },
});
