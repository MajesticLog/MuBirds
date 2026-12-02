// Configuration Playwright (outil de développement, absent de la page publiée).
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  // Petit serveur local : lottie-web ne peut pas lire un JSON en file://.
  webServer: {
    command: 'node tests/serve.js',
    url: 'http://127.0.0.1:8123/anim-test/',
    reuseExistingServer: true,
  },
  use: { baseURL: 'http://127.0.0.1:8123' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } },
  ],
});
