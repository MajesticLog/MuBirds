// Page d'écoute des voix d'oiseaux (web/sound-test) : toutes les voix, le
// pic-vert, et un vrai morceau, sans erreur. Playwright n'entend pas le son :
// on vérifie que tout se charge et se joue sans erreur.
const { test, expect } = require('./fixtures');

test('voix d’oiseaux : chaque voix, le pic-vert et un morceau se jouent sans erreur', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/sound-test/');
  const hasAudio = await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
  test.skip(!hasAudio, "Pas d'API audio dans ce navigateur de test");
  await expect(page.locator('#voices .row')).toHaveCount(10);
  await expect(page.locator('#tracks select').first()).toBeVisible({ timeout: 15000 });
  // Deux fois chaque bouton, vite : les notes se chevauchent.
  for (let round = 0; round < 2; round++) {
    for (const button of await page.locator('[data-play]').all()) { await button.click(); await page.waitForTimeout(100); }
  }
  await page.locator('#beat').click();
  await page.waitForTimeout(1000);
  // Les voix proposées pour Galway : batterie → pic-vert.
  await page.locator('#example').selectOption('galway');
  await expect(page.locator('#tracks select').first()).toHaveValue('pic-vert');
  await page.locator('#play').click();
  await expect(page.locator('#play')).toHaveText('Arrêter', { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.locator('#play').click();
  await expect(page.locator('#play')).toHaveText('Écouter');
  expect(errors).toEqual([]);
});
