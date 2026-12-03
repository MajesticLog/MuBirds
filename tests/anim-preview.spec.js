// Page d'aperçu de l'animation d'analyse (web/anim-preview/) : un fichier
// audio choisi sur l'ordinateur, lu dans le navigateur seulement, et un
// avancement simulé bloc par bloc.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./fixtures');

test('aperçu de l’animation : fichier lu dans le navigateur, avancement simulé, rien envoyé', async ({ page }) => {
  const errors = [];
  const apiCalls = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('request', (req) => { if (req.url().includes('/api/')) apiCalls.push(req.url()); });
  await page.goto('http://127.0.0.1:7860/anim-preview/');
  // Sans fichier : forme générique, 12 blocs.
  await expect(page.locator('#model-anim .block')).toHaveCount(12);
  // Un vrai mp3 de 60 s : 12 blocs, puis 2 blocs analysés avec le bouton.
  const mp3 = path.join(__dirname, '..', 'web', 'data', 'examples', 'galway.mp3');
  await page.locator('#file').setInputFiles({ name: 'galway.mp3', mimeType: 'audio/mpeg', buffer: fs.readFileSync(mp3) });
  await expect(page.locator('#count')).toHaveText('0 sur 12 blocs analysés', { timeout: 10000 });
  await page.locator('#plus').click();
  await page.locator('#plus').click();
  await expect(page.locator('#model-anim .block.done')).toHaveCount(2);
  await expect(page.locator('#count')).toHaveText('2 sur 12 blocs analysés');
  await expect(page.locator('#model-anim')).toHaveAttribute('data-phase', 'split', { timeout: 10000 });
  expect(apiCalls).toEqual([]);
  expect(errors).toEqual([]);
});

// Bug du 2026-12-03 : quand la bulle du zoom se refermait, la forme d'onde
// (déjà celle du bloc suivant) réapparaissait un instant dedans.
test('animation : le son du zoom ne réapparaît pas quand la bulle se referme', async ({ page }) => {
  await page.goto('http://127.0.0.1:7860/anim-preview/');
  const log = await page.evaluate(async () => {
    const out = [];
    const el = document.getElementById('model-anim');
    const t0 = performance.now();
    while (performance.now() - t0 < 8500) { // un tour complet et le début du suivant
      const z = el.querySelector('.zoom');
      const w = el.querySelector('.zoom-wave');
      if (z) out.push({ phase: el.dataset.phase, bulle: +getComputedStyle(z).opacity, son: +getComputedStyle(w).opacity });
      await new Promise((r) => setTimeout(r, 30));
    }
    return out;
  });
  expect(log.some((x) => x.phase === 'focus' && x.son > 0.9)).toBe(true); // le zoom montre bien le son
  expect(log.filter((x) => x.phase === 'whole' && x.bulle > 0.05 && x.son > 0.05)).toEqual([]);
});

// Bug du 2026-12-03 : sur le premier (ou le dernier) bloc, la pointe de la
// bulle chevauchait le coin arrondi et faisait une forme bizarre.
test('animation : la pointe de la bulle est sous la tuile, sur un bord droit près des coins', async ({ page }) => {
  await page.goto('http://127.0.0.1:7860/anim-preview/');
  for (const [done, edge] of [[0, 'edge-left'], [5, null], [11, 'edge-right']]) {
    await page.evaluate((d) => modelAnim.progress([d, 12]), done);
    await expect(page.locator('#model-anim')).toHaveAttribute('data-phase', 'whole', { timeout: 10000 });
    await expect(page.locator('#model-anim')).toHaveAttribute('data-phase', 'focus', { timeout: 10000 });
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const el = document.getElementById('model-anim');
      const tile = el.querySelector('.block.current').getBoundingClientRect();
      const zoom = el.querySelector('.zoom');
      const z = zoom.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(zoom, '::before').left) - (tile.left + tile.width / 2 - z.left);
      return { gap, left: zoom.classList.contains('edge-left'), right: zoom.classList.contains('edge-right') };
    });
    expect(Math.abs(m.gap)).toBeLessThanOrEqual(4);
    expect(m.left).toBe(edge === 'edge-left');
    expect(m.right).toBe(edge === 'edge-right');
  }
});
