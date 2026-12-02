// Tests des morceaux d'exemple (web/examples.js) : menu, chargement sans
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

test('le premier exemple est là dès l’ouverture, sans son ; small et medium', async ({ page }) => {
  const errors = await openPage(page);
  await expect(page.locator('#example option')).toHaveText(TITLES);
  await expect(page.locator('#example')).toBeEnabled();
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 20000 });
  await expect(page.locator('#stage-empty')).toBeHidden();
  await expect(page.locator('#player-info')).toContainText('Adeste Fideles (Shorter) · muscriptor-small · 60 s');
  await expect(page.locator('#results input')).toHaveCount(2);
  await expect(page.locator('#results input[value="muscriptor-small"]')).toBeChecked();
  const perches = await page.locator('#branch .perch').count();
  expect(perches).toBeGreaterThanOrEqual(1);
  await expect(page.locator('#scores canvas')).toHaveCount(perches);
  await expect(page.locator('#with-original')).toBeEnabled();
  expect(await page.locator('#original').getAttribute('src')).toMatch(/^blob:/);
  expect(await page.evaluate(() => window.mubirdsPlayer.isPlaying())).toBe(false);
  expect(errors).toEqual([]);
});

test('choisir un autre exemple, puis passer à medium', async ({ page }) => {
  const errors = await openPage(page);
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 20000 });
  await page.locator('#example').selectOption({ label: 'Galway' });
  await expect(page.locator('#player-info')).toContainText('Galway · muscriptor-small', { timeout: 20000 });
  await page.locator('#results input[value="muscriptor-medium"]').check();
  await expect(page.locator('#player-info')).toContainText('Galway · muscriptor-medium');
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 20000 });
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
