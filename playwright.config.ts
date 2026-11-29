import { defineConfig, devices } from '@playwright/test';

// e2e runs against the built site (npm run build:site), served by vite preview. WebGL2 comes from
// SwiftShader, so pixel hashes in e2e/hashes.json are SwiftShader's; GPUs differ in their last bits.
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: { command: 'npx vite preview', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
