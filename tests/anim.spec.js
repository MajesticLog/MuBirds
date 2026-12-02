// Tests de la branche de test : oiseaux dessinés (Lottie) et SVG,
// métronome, oiseaux inactifs, nombre d'oiseaux, orientation.
const { test, expect } = require('@playwright/test');

// Ouvre la page et relève les erreurs de console.
async function openPage(page) {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/anim-test/');
  // 7 oiseaux Lottie à décoder : jusqu'à ~6 s dans WebKit quand tous les tests tournent en parallèle.
  await expect(page.locator('#play')).toBeEnabled({ timeout: 15000 });
  return errors;
}

async function chooseKind(page, kind) {
  await page.locator(`input[name="kind"][value="${kind}"]`).check();
  await expect(page.locator('#branch')).toHaveAttribute('data-kind', kind);
  await expect(page.locator('#play')).toBeEnabled({ timeout: 15000 });
}

// Les tests de son sont sautés là où il n'y a pas d'API audio
// (WebKit de Playwright sous Windows ; Safari sur iPhone l'a, à vérifier à la main).
async function skipWithoutAudio(page) {
  const hasAudio = await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
  test.skip(!hasAudio, "Pas d'API audio dans ce navigateur de test");
}

test('7 oiseaux dessinés au repos (idle 0–60 en boucle), sans erreur', async ({ page }) => {
  const errors = await openPage(page);
  await expect(page.locator('#status')).toHaveText('Oiseaux dessinés : au repos');
  await expect(page.locator('#branch .perch')).toHaveCount(7);
  await expect(page.locator('#branch .perch svg').first()).toBeVisible();

  // Image du premier oiseau relevée pendant 3 s (idle dure 2 s) : dans 0–60, et reboucle.
  const frames = [];
  for (let i = 0; i < 30; i++) {
    frames.push(await page.evaluate(() => window.birdTest.perches[0].bird.absoluteFrame()));
    await page.waitForTimeout(100);
  }
  expect(Math.min(...frames)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...frames)).toBeLessThanOrEqual(60);
  expect(frames.some((f, i) => i > 0 && f < frames[i - 1]), `images : ${frames.map(Math.round)}`).toBe(true);
  expect(errors).toEqual([]);
});

test('oiseaux dessinés : vert à gauche, rouge à droite, couleurs d’origine pour le premier de chaque modèle', async ({ page }) => {
  const errors = await openPage(page);
  const info = await page.evaluate(() => window.birdTest.perches.map((p) => ({
    name: p.name, facing: p.spec.facing, hue: p.spec.variant.hueRotate, scale: p.spec.variant.scale,
  })));
  expect(info.map((b) => b.facing)).toEqual(['right', 'right', 'right', 'right', 'left', 'left', 'left']);
  expect(info[0]).toMatchObject({ name: 'basse', hue: 0, scale: 1 }); // premier vert
  expect(info[4]).toMatchObject({ name: 'violon', hue: 0, scale: 1 }); // premier rouge
  for (const b of info.filter((_, i) => i !== 0 && i !== 4)) {
    expect(b.hue).not.toBe(0);
    expect(b.scale).toBeGreaterThanOrEqual(0.8);
    expect(b.scale).toBeLessThanOrEqual(1.2);
  }
  // Teintes toutes différentes entre variantes.
  const hues = info.filter((b) => b.hue !== 0).map((b) => b.hue);
  expect(new Set(hues).size).toBe(hues.length);

  // Même résultat au rechargement (variantes tirées du nom, pas du hasard).
  await page.reload();
  await expect(page.locator('#play')).toBeEnabled();
  const again = await page.evaluate(() => window.birdTest.perches.map((p) => p.spec.variant));
  expect(again).toEqual(info.map((b) => ({ hueRotate: b.hue, scale: b.scale })));
  expect(errors).toEqual([]);
});

test('oiseaux SVG : 7 oiseaux, tournés vers le centre (Olive retourné)', async ({ page }) => {
  const errors = await openPage(page);
  await chooseKind(page, 'svg');
  await expect(page.locator('#status')).toHaveText('Oiseaux SVG : au repos');
  await expect(page.locator('#branch .perch svg.bird')).toHaveCount(7);
  const info = await page.evaluate(() => window.birdTest.perches.map((p) => {
    const natural = p.spec.facing;
    const shown = p.spec.flipped ? (natural === 'right' ? 'left' : 'right') : natural;
    return { name: p.name, shown, flipped: p.spec.flipped };
  }));
  // Gauche du centre : regardent à droite ; droite du centre : regardent à gauche.
  expect(info.slice(0, 3).map((b) => b.shown)).toEqual(['right', 'right', 'right']);
  expect(info.slice(4).map((b) => b.shown)).toEqual(['left', 'left', 'left']);
  expect(info.filter((b) => b.flipped).map((b) => b.name)).toEqual(['Olive']);
  await expect(page.locator('.flip.flipped')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('nombre d’oiseaux : 2 oiseaux = un vert et un rouge d’origine ; aller-retour entre modes', async ({ page }) => {
  const errors = await openPage(page);
  await page.locator('#count').selectOption('2');
  await expect(page.locator('#branch .perch')).toHaveCount(2);
  await expect(page.locator('#play')).toBeEnabled();
  const two = await page.evaluate(() => window.birdTest.perches.map((p) => [p.spec.facing, p.spec.variant.hueRotate]));
  expect(two).toEqual([['right', 0], ['left', 0]]);

  // Plusieurs bascules rapides : à la fin, le bon nombre d'animations Lottie.
  for (const kind of ['svg', 'lottie', 'svg', 'lottie']) await page.locator(`input[name="kind"][value="${kind}"]`).check();
  await expect(page.locator('#play')).toBeEnabled();
  await expect(page.locator('#branch .perch')).toHaveCount(2);
  expect(await page.evaluate(() => lottie.getRegisteredAnimations().length)).toBe(2);
  await chooseKind(page, 'svg');
  expect(await page.evaluate(() => lottie.getRegisteredAnimations().length)).toBe(0);
  await page.locator('#count').selectOption('1');
  await expect(page.locator('#branch .perch svg.bird')).toHaveCount(1);
  expect(errors).toEqual([]);
});

// Métronome, oiseaux dessinés : à chaque temps, beat (61–90) est relancé à la
// vitesse (29/30) × (BPM/60) ; si c'est juste, l'oiseau finit son cycle
// (image ~90) au moment où arrive le temps suivant.
for (const bpm of [120, 90]) {
  test(`dessinés : beat calé sur le métronome à ${bpm} BPM, puis retour à idle`, async ({ page }) => {
    const errors = await openPage(page);
    await skipWithoutAudio(page);
    await page.locator(`input[name="bpm"][value="${bpm}"]`).check();
    await page.locator('#play').click();
    await expect(page.locator('#status')).toHaveText(`Oiseaux dessinés : danse à ${bpm} BPM`);

    await page.waitForTimeout(3000);
    const beats = await page.evaluate(() => window.birdTest.beats);
    const beatSec = 60 / bpm;
    expect(beats.length).toBeGreaterThanOrEqual(Math.floor(3 / beatSec) - 1);
    expect(beats.length).toBeLessThanOrEqual(Math.ceil(3 / beatSec) + 1);

    const gaps = beats.slice(1).map((b, i) => (b.at - beats[i].at) / 1000).sort((a, b) => a - b);
    expect(Math.abs(gaps[Math.floor(gaps.length / 2)] - beatSec)).toBeLessThan(0.04);

    const before = beats.slice(1).map((b) => b.frameBefore).sort((a, b) => a - b);
    expect(before[Math.floor(before.length / 2)], `images avant relance : ${before.map(Math.round)}`).toBeGreaterThanOrEqual(85);

    // Tous les oiseaux dansent : segment beat (première image 61).
    expect(await page.evaluate(() => window.birdTest.perches.every((p) => p.bird.anim.firstFrame === 61))).toBe(true);

    await page.locator('#play').click();
    await expect(page.locator('#status')).toHaveText('Oiseaux dessinés : au repos');
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => window.birdTest.perches.every((p) => p.bird.absoluteFrame() <= 60))).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('SVG : la classe beat est relancée à chaque temps, durée = un temps', async ({ page }) => {
  const errors = await openPage(page);
  await skipWithoutAudio(page);
  await chooseKind(page, 'svg');
  await page.locator('#play').click();
  await expect(page.locator('#status')).toHaveText('Oiseaux SVG : danse à 120 BPM');
  await expect(page.locator('#branch svg.bird.beat')).toHaveCount(7);
  const duration = await page.evaluate(() =>
    getComputedStyle(document.querySelector('#branch svg.bird.beat .bird__body-group')).animationDuration);
  expect(duration).toBe('0.5s');
  await page.waitForTimeout(2000);
  const beats = await page.evaluate(() => window.birdTest.beats.length);
  expect(beats).toBeGreaterThanOrEqual(4);

  // Arrêt : la classe disparaît à la fin du temps en cours, l'oiseau reprend idle.
  await page.locator('#play').click();
  await expect(page.locator('#branch svg.bird.beat')).toHaveCount(0, { timeout: 1500 });
  expect(errors).toEqual([]);
});

for (const kind of ['lottie', 'svg']) {
  test(`${kind} : clic sur un oiseau = silencieux, nouveau clic = il reprend`, async ({ page }) => {
    const errors = await openPage(page);
    await skipWithoutAudio(page);
    await chooseKind(page, kind);
    await page.locator('#play').click();
    await page.waitForTimeout(800);

    const second = page.locator('#branch .perch').nth(1);
    await second.click();
    await expect(second).toHaveClass(/muted/);
    await expect(page.locator('#labels > div').nth(1).locator('.state')).toHaveText('silencieux');
    await expect(second.locator('.zzz')).toHaveCSS('opacity', '1');
    await page.waitForTimeout(1200); // fin du temps en cours, puis repos

    // L'oiseau silencieux ne danse plus ; les autres oui.
    const dancing = () => page.evaluate((k) => window.birdTest.perches.map((p) => (k === 'lottie'
      ? p.bird.anim.firstFrame === 61
      : p.bird.svg.classList.contains('beat'))), kind);
    let state = await dancing();
    expect(state[1]).toBe(false);

    await second.click();
    await expect(second).not.toHaveClass(/muted/);
    // Il reprend au temps suivant : on attend qu'il danse (au plus ~1 temps).
    await expect.poll(async () => (await dancing())[1], { timeout: 1500, intervals: [50] }).toBe(true);
    expect(errors).toEqual([]);
  });
}

// Correction en mémoire des exports : les images des yeux reçoivent
// l'opacité animée de leur groupe (fichier Lottie non modifié).
for (const name of ['greenBird', 'redBird']) {
  test(`${name} : opacité des yeux corrigée au chargement`, async ({ page }) => {
    const errors = await openPage(page);
    const eyes = await page.evaluate(async (file) => {
      const box = document.createElement('div');
      document.body.appendChild(box);
      const anim = await loadBird(box, `../birds/${file}.json`);
      const at5 = (l) => l.ks.o.k.filter((k) => k.t <= 5).pop().s[0];
      const result = anim.animationData.layers
        .filter((l) => l.ty === 2 && /eye/i.test(l.nm))
        .map((l) => ({ nm: l.nm, animated: l.ks.o.a === 1, at5: at5(l) }));
      return { totalFrames: anim.totalFrames, result };
    }, name);
    expect(eyes.totalFrames).toBe(180);
    expect(eyes.result).toEqual([
      { nm: 'green_eyesClosed 1', animated: true, at5: 0 },
      { nm: 'green_eyes 1', animated: true, at5: 100 },
    ]);
    expect(errors).toEqual([]);
  });
}
