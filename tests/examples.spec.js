// Tests des morceaux d'exemple (web/examples.js) : bulle, chargement sans
// analyse, small et medium, crédits. Utilise les vrais fichiers de
// web/data/examples (extraits et résultats préparés par tools/make_examples.py).
const { test, expect } = require('./fixtures');

const BASE = 'http://127.0.0.1:7860';
const TITLES = ['Adeste Fideles (Shorter)', 'Fuzzball Parade', 'Galway', 'Island Meet and Greet', 'Magic Escape Room', 'Verano Sensual'];

async function openPage(page) {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${BASE}/`);
  return errors;
}

test('rien n’est chargé à l’ouverture ; un exemple choisi fait arriver les oiseaux, sans son', async ({ page }) => {
  const errors = await openPage(page);
  await page.waitForTimeout(500);
  await expect(page.locator('#scene-birds')).toBeHidden();
  await page.locator('#open-examples').click();
  await expect(page.locator('#examples-list .chip')).toHaveText(TITLES);
  await page.locator('#examples-list .chip', { hasText: 'Galway' }).click();
  await expect(page.locator('#examples-bubble')).toBeHidden();
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 20000 });
  await expect(page.locator('#player-info')).toContainText('Galway · small · 110 BPM');
  const perches = await page.locator('#perches .perch').count();
  expect(perches).toBeGreaterThanOrEqual(1);
  await expect(page.locator('#scores canvas')).toHaveCount(perches);
  await expect(page.locator('#with-original')).toBeEnabled();
  expect(await page.evaluate(() => window.mubirdsPlayer.isPlaying())).toBe(false);
  // Le robot passe au résultat medium du même exemple.
  await page.locator('#model-btn').click();
  await expect(page.locator('#player-info')).toContainText('Galway · medium');
  // L'exemple choisi est marqué dans la bulle.
  await page.locator('#open-examples').click();
  await expect(page.locator('#examples-list .chip[aria-current="true"]')).toHaveText('Galway');
  expect(errors).toEqual([]);
});

test('crédits des exemples dans l’« À propos » (CC BY 4.0)', async ({ page }) => {
  const errors = await openPage(page);
  await page.locator('#about-open').click();
  await expect(page.locator('#credits li')).toHaveCount(6);
  for (const title of TITLES) await expect(page.locator('#credits')).toContainText(`"${title}" Kevin MacLeod (incompetech.com)`);
  await expect(page.locator('#credits a[href="https://creativecommons.org/licenses/by/4.0/"]')).toHaveCount(6);
  expect(errors).toEqual([]);
});

test('les fichiers d’exemple existent et ont le bon format', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'un seul navigateur suffit');
  const index = await (await request.get(`${BASE}/data/examples.json`)).json();
  expect(index.examples.map((e) => e.title)).toEqual(TITLES);
  for (const e of index.examples) {
    expect((await request.get(`${BASE}/${e.audio}`)).status()).toBe(200);
    for (const size of ['small', 'medium']) {
      const r = await (await request.get(`${BASE}/${e.results[size]}`)).json();
      expect(r.model).toBe(`muscriptor-${size}`);
      expect(r.duration).toBeGreaterThan(59);
      expect(Array.isArray(r.tracks)).toBe(true);
      for (const t of r.tracks) expect(t.notes[0]).toEqual(expect.objectContaining({ pitch: expect.any(Number), start: expect.any(Number), duration: expect.any(Number) }));
    }
  }
});
