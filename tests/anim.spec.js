// Tests du test d'animation : idle, beat sur métronome, retour à idle.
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

// Étape 2 : métronome. À chaque temps, l'oiseau relance « beat » (61–90)
// à la vitesse tempo / 60. Si la vitesse est juste, le cycle se termine
// (image 90) au moment où arrive le temps suivant.
for (const bpm of [120, 90]) {
  test(`beat calé sur le métronome à ${bpm} BPM, puis retour à idle`, async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/anim-test/');
    // WebKit de Playwright sous Windows n'a pas d'API audio : test sauté là-bas.
    // (Safari sur un vrai iPhone l'a : à vérifier à la main.)
    const hasAudio = await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
    test.skip(!hasAudio, "Pas d'API audio dans ce navigateur de test");
    await expect(page.locator('#play')).toBeEnabled();
    await page.locator(`input[name="bpm"][value="${bpm}"]`).check();
    await page.locator('#play').click();
    await expect(page.locator('#status')).toHaveText(`Danse à ${bpm} BPM (beat)`);
    await expect(page.locator('#play')).toHaveText('Arrêter');

    await page.waitForTimeout(3000);
    const beats = await page.evaluate(() => window.birdTest.beats);
    const beatSec = 60 / bpm;

    // Nombre de temps cohérent avec 3 s de lecture (à un temps près, plus le démarrage).
    expect(beats.length).toBeGreaterThanOrEqual(Math.floor(3 / beatSec) - 1);
    expect(beats.length).toBeLessThanOrEqual(Math.ceil(3 / beatSec) + 1);

    // Écart entre deux temps : médiane à ±40 ms de la durée théorique.
    const gaps = beats.slice(1).map((b, i) => (b.at - beats[i].at) / 1000).sort((a, b) => a - b);
    const median = gaps[Math.floor(gaps.length / 2)];
    expect(Math.abs(median - beatSec)).toBeLessThan(0.04);

    // Juste avant chaque relance (sauf la première), l'oiseau a fini son cycle :
    // image proche de 90. Médiane ≥ 85.
    const before = beats.slice(1).map((b) => b.frameBefore).sort((a, b) => a - b);
    const medianFrame = before[Math.floor(before.length / 2)];
    expect(medianFrame, `images avant relance : ${before.map(Math.round).join(',')}`).toBeGreaterThanOrEqual(85);

    // Arrêt : fin du temps en cours, puis idle (images 0–60).
    await page.locator('#play').click();
    await expect(page.locator('#status')).toHaveText('Au repos (idle)', { timeout: 2000 });
    await expect(page.locator('#play')).toHaveText('Jouer');
    await page.waitForTimeout(300);
    const frame = await page.evaluate(() => window.birdTest.absoluteFrame());
    expect(frame).toBeLessThanOrEqual(60);

    expect(errors).toEqual([]);
  });
}

// Les deux oiseaux se chargent, et la correction en mémoire donne aux images
// des yeux l'opacité animée de leur groupe (fichier Lottie non modifié).
for (const name of ['greenBird', 'redBird']) {
  test(`${name} : chargement et opacité des yeux corrigée`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/anim-test/');
    const result = await page.evaluate(async (file) => {
      const box = document.createElement('div');
      document.body.appendChild(box);
      const anim = await loadBird(box, `../birds/${file}.json`);
      const layers = anim.animationData.layers;
      const eyeImages = layers.filter((l) => l.ty === 2 && /eye/i.test(l.nm));
      // Opacité à l'image 5 (idle, yeux ouverts) : 0 pour les yeux fermés, 100 pour les ouverts.
      const at5 = (l) => l.ks.o.k.filter((k) => k.t <= 5).pop().s[0];
      return {
        totalFrames: anim.totalFrames,
        eyes: eyeImages.map((l) => ({ nm: l.nm, animated: l.ks.o.a === 1, at5: at5(l) })),
      };
    }, name);
    expect(result.totalFrames).toBe(180);
    expect(result.eyes).toEqual([
      { nm: 'green_eyesClosed 1', animated: true, at5: 0 },
      { nm: 'green_eyes 1', animated: true, at5: 100 },
    ]);
    expect(errors).toEqual([]);
  });
}
