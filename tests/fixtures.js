// Fixture Playwright commune aux tests locaux : le navigateur reçoit les
// fichiers de web/ directement depuis le disque, et les bibliothèques du CDN
// depuis une copie locale (tests/.cache, faite au premier passage).
//
// Pourquoi : sur la machine de développement, quand beaucoup de navigateurs
// chargent la page en même temps, des requêtes vers le serveur local restent
// bloquées 10 à 30 s (le même serveur répond en moins d'une seconde à 400
// requêtes envoyées directement depuis Node). Cause probable, non vérifiée :
// l'antivirus qui inspecte le trafic des navigateurs.
// Les appels au serveur (/api/...) passent toujours par le réseau : ils
// testent le vrai serveur.
const fs = require('fs');
const path = require('path');
const base = require('@playwright/test');

const WEB = path.resolve(__dirname, '..', 'web');
const CACHE = path.join(__dirname, '.cache');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

// Fichier de web/ correspondant à une adresse, ou null.
function webFile(url) {
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(WEB, p);
  if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
  return file;
}

const test = base.test.extend({
  page: async ({ page }, use) => {
    // Fichiers de la page, servis par le serveur de fichiers (8123) ou par FastAPI (7860).
    await page.route(/^http:\/\/127\.0\.0\.1:(8123|7860)\//, async (route) => {
      const url = new URL(route.request().url());
      const file = url.pathname.startsWith('/api/') ? null : webFile(url);
      if (!file) return route.continue();
      await route.fulfill({
        status: 200,
        contentType: TYPES[path.extname(file)] || 'application/octet-stream',
        body: fs.readFileSync(file),
      });
    });
    // Bibliothèques du CDN : copie locale, téléchargée une fois par le navigateur.
    await page.route(/^https:\/\/cdn\.jsdelivr\.net\//, async (route) => {
      const url = route.request().url();
      const file = path.join(CACHE, url.replace(/^https:\/\//, '').replace(/[^a-zA-Z0-9.@-]/g, '_'));
      if (!fs.existsSync(file)) {
        const response = await route.fetch();
        if (!response.ok()) return route.fulfill({ response });
        fs.mkdirSync(CACHE, { recursive: true });
        fs.writeFileSync(file, await response.body());
      }
      await route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: fs.readFileSync(file) });
    });
    await use(page);
  },
});

module.exports = { test, expect: base.expect };
