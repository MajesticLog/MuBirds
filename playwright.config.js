// Configuration Playwright (outil de développement, absent de la page publiée).
const path = require('path');
const { defineConfig, devices } = require('@playwright/test');

// Sous Windows, la commande passe par cmd, qui lit « / » comme une option : chemin Windows.
const python = process.platform === 'win32' ? path.join('.venv', 'Scripts', 'python.exe') : '.venv/bin/python';

module.exports = defineConfig({
  testDir: './tests',
  webServer: [
    // Petit serveur de fichiers pour la branche de test (anim.spec.js).
    {
      command: 'node tests/serve.js',
      url: 'http://127.0.0.1:8123/anim-test/',
      reuseExistingServer: true,
    },
    // Le vrai serveur FastAPI, comme dans le Space (kit.spec.js).
    // Les fichiers envoyés vont dans tests/.uploads pour vérifier leur suppression.
    {
      command: `${python} -m uvicorn server.app:app --host 127.0.0.1 --port 7860`,
      url: 'http://127.0.0.1:7860/api/health',
      reuseExistingServer: true,
      env: { MUBIRDS_UPLOAD_DIR: path.resolve(__dirname, 'tests/.uploads') },
    },
  ],
  // Navigateurs de test en français : la page choisit sa langue d'après le
  // navigateur (le test i18n.spec.js passe en anglais lui-même).
  use: { baseURL: 'http://127.0.0.1:8123', locale: 'fr-FR' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // Simulation mobile avec audio (Chromium, écran et tactile d'un Pixel 7).
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
    // Simulation iPhone : WebKit de Playwright sous Windows n'a pas d'API audio,
    // les tests de son y sont sautés.
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } },
  ],
});
