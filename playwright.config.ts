import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://127.0.0.1:4173', hasTouch: true },
  projects: [320, 375, 390].map(width => ({
    name: `portrait-${width}`,
    use: { viewport: { width, height: 844 } },
  })),
  webServer: {
    command: 'npm run dev -- --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
});
