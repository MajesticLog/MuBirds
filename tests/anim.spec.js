// Tests du test d'animation, étape 1 : idle en boucle, sans erreur console.
const { test, expect } = require('@playwright/test');

test('l’oiseau se charge et joue idle (0–60) en boucle, sans erreur', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/anim-test/');
  await expect(page.locator('#status')).toHaveText('Au repos (idle)');
  await expect(page.locator('#bird svg')).toBeVisible();
  await expect(page.locator('#play')).toBeVisible();

  // Relever le numéro d'image absolu pendant 3 s (idle dure 2 s) :
  // il doit rester dans 0–60 et repasser par le début (boucle).
  const frames = [];
  for (let i = 0; i < 30; i++) {
    frames.push(await page.evaluate(() => {
      const b = window.birdTest.bird;
      return b.firstFrame + b.currentFrame; // currentFrame est relatif au segment
    }));
    await page.waitForTimeout(100);
  }
  expect(Math.min(...frames)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...frames)).toBeLessThanOrEqual(60);
  const wrapped = frames.some((f, i) => i > 0 && f < frames[i - 1]);
  expect(wrapped, `images relevées : ${frames.map(Math.round).join(',')}`).toBe(true);

  expect(errors).toEqual([]);
});

test('l’oiseau rouge se charge aussi (même export Glaxnimate)', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/anim-test/');
  const frames = await page.evaluate(() => new Promise((resolve, reject) => {
    const box = document.createElement('div');
    document.body.appendChild(box);
    const red = lottie.loadAnimation({ container: box, renderer: 'svg', autoplay: false, path: '../birds/redBird.json' });
    red.addEventListener('DOMLoaded', () => resolve(red.totalFrames));
    red.addEventListener('data_failed', () => reject(new Error('data_failed')));
  }));
  expect(frames).toBe(180);
  expect(errors).toEqual([]);
});
