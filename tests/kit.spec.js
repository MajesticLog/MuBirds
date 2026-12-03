// Tests du kit (phase 0) : page servie par FastAPI, route /api/transcribe,
// limites, file d'attente, suppression des fichiers.
// MuScriptor n'est pas installé en local : l'analyse doit échouer proprement.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./fixtures');

const BASE = 'http://127.0.0.1:7860';
const UPLOADS = path.join(__dirname, '.uploads', 'mubirds');

// Fabrique un fichier WAV de silence (mono, 16 bits, 8 kHz) de `seconds` secondes.
function silenceWav(seconds) {
  const rate = 8000;
  const dataSize = rate * seconds * 2;
  const b = Buffer.alloc(44 + dataSize);
  b.write('RIFF', 0); b.writeUInt32LE(36 + dataSize, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(dataSize, 40);
  return b;
}

async function openKit(page) {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${BASE}/`);
  return errors;
}

// Attend la fin d'un travail et renvoie son dernier état.
async function waitJob(request, id) {
  let job;
  await expect.poll(async () => {
    job = await (await request.get(`${BASE}/api/jobs/${id}`)).json();
    return job.status;
  }, { timeout: 15000 }).toMatch(/done|error/);
  return job;
}

function uploadsLeft() {
  return fs.existsSync(UPLOADS) ? fs.readdirSync(UPLOADS) : [];
}

// Le dossier des envois finit vide. On attend un peu : les tests d'envoi
// depuis la page (4 navigateurs en parallèle) y passent aussi brièvement.
async function expectUploadsEmpty() {
  await expect.poll(uploadsLeft, { timeout: 15000 }).toEqual([]);
}

test('page servie par FastAPI : écran de repos, état du serveur, à propos, sans erreur', async ({ page }) => {
  const errors = await openKit(page);
  await expect(page).toHaveTitle(/MuScriptor · Birds demo/);
  // Au repos : le titre, la ligne qui présente MuScriptor, les 4 boutons ; ni oiseaux, ni bulle, ni message.
  await expect(page.locator('h1')).toHaveText('MuScriptor');
  await expect(page.locator('.intro span:visible')).toContainText('Birds demo · un projet perso avec le modèle de transcription musicale de Kyutai et Mirelo');
  await expect(page.locator('.intro a:visible')).toHaveAttribute('href', 'https://github.com/muscriptor/muscriptor');
  await expect(page.locator('.dock .ib')).toHaveCount(4);
  await expect(page.locator('#scene-birds')).toBeHidden();
  await expect(page.locator('#analysis')).toBeHidden();
  await expect(page.locator('.bubble')).toHaveCount(2);
  for (const bubble of await page.locator('.bubble').all()) await expect(bubble).toBeHidden();
  await expect(page.locator('#status')).toBeHidden();
  // L'état du serveur s'affiche dans la bulle « ton morceau ».
  // 15 s : sous la charge des 4 navigateurs de test, /api/health a déjà mis plus de 5 s.
  await page.locator('#open-upload').click();
  await expect(page.locator('#upload')).toBeVisible();
  await expect(page.locator('#upload-note')).toHaveText("L'analyse de morceaux n'est pas encore disponible. Les exemples arrivent bientôt.", { timeout: 15000 });
  await page.locator('#about-open').click();
  await expect(page.locator('#about')).toBeVisible();
  await expect(page.locator('#upload')).toBeHidden();
  await expect(page.locator('#about')).toContainText('« Birds demo » (MuBirds en abrégé)');
  await page.locator('#about button[type=submit]').click();
  await expect(page.locator('#about')).toBeHidden();
  // La branche de test reste accessible sur le même serveur.
  const anim = await page.request.get(`${BASE}/anim-test/`);
  expect(anim.status()).toBe(200);
  expect(errors).toEqual([]);
});

test('les bulles : une seule ouverte à la fois ; l’oiseau et le robot les ferment', async ({ page }) => {
  const errors = await openKit(page);
  await page.locator('#open-examples').click();
  await expect(page.locator('#examples-bubble')).toBeVisible();
  await expect(page.locator('#open-examples')).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#open-upload').click();
  await expect(page.locator('#examples-bubble')).toBeHidden();
  await expect(page.locator('#upload')).toBeVisible();
  // Oiseaux SVG par défaut ; le bouton passe aux oiseaux dessinés.
  await expect(page.locator('#kind-btn')).toHaveAttribute('data-kind', 'svg');
  await page.locator('#kind-btn').click();
  await expect(page.locator('#upload')).toBeHidden();
  await expect(page.locator('#kind-btn')).toHaveAttribute('data-kind', 'lottie');
  await page.locator('#open-examples').click();
  await page.locator('#model-btn').click();
  await expect(page.locator('#examples-bubble')).toBeHidden();
  await expect(page.locator('#model-btn')).toHaveAttribute('data-size', 'medium');
  await expect(page.locator('#model-btn .badge')).toHaveText('M');
  // Échap referme aussi.
  await page.locator('#open-upload').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#upload')).toBeHidden();
  expect(errors).toEqual([]);
});

test('envoi depuis la page : refusé sans les droits, puis l’œuf, puis message clair du serveur', async ({ page }) => {
  const errors = await openKit(page);
  await page.locator('#open-upload').click();
  await page.locator('#file').setInputFiles({ name: 'silence.wav', mimeType: 'audio/wav', buffer: silenceWav(2) });
  await expect(page.locator('#drop-text')).toHaveText('silence.wav');
  await page.locator('#send').click();
  await expect(page.locator('#status')).toHaveText(/droits/);
  await expect(page.locator('#status')).toHaveClass(/error/);

  await page.locator('#rights').check();
  await page.locator('#send').click();
  // La bulle se ferme ; l'œuf apparaît le temps que le serveur réponde.
  await expect(page.locator('#upload')).toBeHidden();
  // « occupé » si le test « file pleine » remplit la file au même moment : message clair lui aussi.
  await expect(page.locator('#status')).toHaveText(/pas disponible sur ce serveur|occupé/, { timeout: 15000 });
  await expect(page.locator('#status')).toHaveClass(/error/);
  // Après l'erreur, retour à l'écran de repos.
  await expect(page.locator('#analysis')).toBeHidden();
  expect(errors).toEqual([]);
});

test.describe('API (une seule fois, dans Chromium)', () => {
  // L'un après l'autre : ils partagent le dossier des envois, qu'ils comptent.
  test.describe.configure({ mode: 'serial' });
  // Ces tests parlent directement au serveur : un seul navigateur suffit.
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'tests serveur : un seul navigateur suffit');
  });

  test('santé du serveur', async ({ request }) => {
    const health = await (await request.get(`${BASE}/api/health`)).json();
    expect(health).toEqual({ status: 'ok', model: 'absent', models: {}, max_seconds: 60, max_bytes: 10485760 });
  });

  test('sans la case des droits : 400', async ({ request }) => {
    const r = await request.post(`${BASE}/api/transcribe`, {
      multipart: { file: { name: 'a.wav', mimeType: 'audio/wav', buffer: silenceWav(1) } },
    });
    expect(r.status()).toBe(400);
    expect((await r.json()).detail).toMatch(/droits/);
  });

  test('taille de modèle inconnue : 400 ; medium accepté', async ({ request }) => {
    const bad = await request.post(`${BASE}/api/transcribe`, {
      multipart: { rights: 'oui', model: 'large', file: { name: 'a.wav', mimeType: 'audio/wav', buffer: silenceWav(1) } },
    });
    expect(bad.status()).toBe(400);
    expect((await bad.json()).detail).toMatch(/Modèle inconnu/);
    const ok = await request.post(`${BASE}/api/transcribe`, {
      multipart: { rights: 'oui', model: 'medium', file: { name: 'a.wav', mimeType: 'audio/wav', buffer: silenceWav(1) } },
    });
    expect(ok.status()).toBe(202);
    const job = await waitJob(request, (await ok.json()).job);
    expect(job.error).toMatch(/pas disponible sur ce serveur/);
    await expectUploadsEmpty();
  });

  test('plus de 10 Mo : 413, et rien ne reste sur le disque', async ({ request }) => {
    const r = await request.post(`${BASE}/api/transcribe`, {
      multipart: { rights: 'oui', file: { name: 'big.wav', mimeType: 'audio/wav', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) } },
    });
    expect(r.status()).toBe(413);
    await expectUploadsEmpty();
  });

  test('fichier qui n’est pas de l’audio : erreur lisible, fichier supprimé', async ({ request }) => {
    const r = await request.post(`${BASE}/api/transcribe`, {
      multipart: { rights: 'oui', file: { name: 'faux.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('pas du son') } },
    });
    expect(r.status()).toBe(202);
    const job = await waitJob(request, (await r.json()).job);
    expect(job).toMatchObject({ status: 'error', error: "Ce fichier n'est pas un fichier audio lisible." });
    await expectUploadsEmpty();
  });

  test('morceau de 70 s : accepté, coupé à 60 s, refus propre du modèle absent, fichier supprimé', async ({ request }) => {
    const r = await request.post(`${BASE}/api/transcribe`, {
      multipart: { rights: 'oui', file: { name: 'long.wav', mimeType: 'audio/wav', buffer: silenceWav(70) } },
    });
    expect(r.status()).toBe(202);
    const body = await r.json();
    expect(body.job).toMatch(/^[0-9a-f]{32}$/);
    const job = await waitJob(request, body.job);
    expect(job.status).toBe('error');
    expect(job.error).toMatch(/pas disponible sur ce serveur/);
    await expectUploadsEmpty();
  });

  test('file pleine : 503 « serveur occupé »', async ({ request }) => {
    // 1 en cours + 3 en attente, puis un de trop. Les fichiers de 60 s
    // occupent la file le temps que ffmpeg les traite.
    const send = () => request.post(`${BASE}/api/transcribe`, {
      multipart: { rights: 'oui', file: { name: 'x.wav', mimeType: 'audio/wav', buffer: silenceWav(60) } },
    });
    const responses = await Promise.all([send(), send(), send(), send(), send(), send()]);
    const codes = responses.map((x) => x.status());
    expect(codes).toContain(503);
    const busy = responses.find((x) => x.status() === 503);
    expect((await busy.json()).detail).toMatch(/occupé/);
    // Les travaux acceptés se terminent, et tous les fichiers sont supprimés.
    for (const x of responses.filter((y) => y.status() === 202)) await waitJob(request, (await x.json()).job);
    await expectUploadsEmpty();
  });

  test('travail inconnu : 404', async ({ request }) => {
    const r = await request.get(`${BASE}/api/jobs/inconnu`);
    expect(r.status()).toBe(404);
  });
});
