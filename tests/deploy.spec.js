// Vérification du Space en ligne (phase 0, étape 5 du plan : « Space en ligne,
// page en ligne, appel de l'un à l'autre »).
// Ne tourne que si MUBIRDS_URL est défini, par exemple :
//   MUBIRDS_URL=https://potiron-mubirds.hf.space npx playwright test deploy
const { test, expect } = require('@playwright/test');

const URL = process.env.MUBIRDS_URL;
test.skip(!URL, 'MUBIRDS_URL non défini : vérification du Space en ligne sautée');

test('Space en ligne : la page s’affiche et parle au serveur, sans erreur', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto(`${URL}/`);
  await expect(page).toHaveTitle(/MuBirds · MuScriptor Birds demo/);
  // L'état du serveur (venu de /api/health) s'affiche dans la bulle « ton morceau ».
  await page.locator('#open-upload').click();
  await page.waitForTimeout(3000);
  await expect(page.locator('#upload-note')).toHaveText(/pas encore disponible|se réveille|^$/, { timeout: 30000 });
  await expect(page.locator('#upload-note')).not.toHaveText(/ne répond pas/);

  const health = await (await page.request.get(`${URL}/api/health`)).json();
  expect(health.status).toBe('ok');

  // La branche de test et un oiseau Lottie sont servis.
  expect((await page.request.get(`${URL}/anim-test/`)).status()).toBe(200);
  expect((await page.request.get(`${URL}/birds/greenBird.json`)).status()).toBe(200);
  expect(errors).toEqual([]);
});

test('Space en ligne : sans la case des droits, 400', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'un seul navigateur suffit');
  const r = await request.post(`${URL}/api/transcribe`, {
    multipart: { file: { name: 'a.wav', mimeType: 'audio/wav', buffer: Buffer.from('RIFF') } },
  });
  expect(r.status()).toBe(400);
});
