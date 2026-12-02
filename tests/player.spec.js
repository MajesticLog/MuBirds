// Tests du lecteur (web/player.js) : oiseaux, partitions, lecture.
// MuScriptor n'est pas installé en local : on donne au lecteur de petits
// résultats fabriqués ici, au format du serveur. Ces notes n'existent que
// dans ce test.
const { test, expect } = require('./fixtures');

const BASE = 'http://127.0.0.1:7860';

function fakeResult(size, tracks, duration = 4) {
  return {
    duration, trimmed: false, model: `muscriptor-${size}`,
    bpm: 120, steady: true, beats: [0.5, 1, 1.5, 2, 2.5, 3, 3.5], downbeats: [0.5, 2.5], beats_per_bar: 4,
    tracks, timing: { beats_seconds: 1, notes_seconds: 9 },
  };
}
const PIANO = { instrument: 'acoustic_piano', notes: [{ pitch: 60, start: 0.1, duration: 0.4 }, { pitch: 64, start: 0.6, duration: 0.4 }] };
const DRUMS = { instrument: 'drums', notes: [{ pitch: 36, start: 0.1, duration: 0 }, { pitch: 42, start: 0.1, duration: 0 }, { pitch: 42, start: 0.35, duration: 0 }, { pitch: 49, start: 1, duration: 0 }] };
const VIOLIN = { instrument: 'violin', notes: [{ pitch: 76, start: 0.2, duration: 1 }] };
const track = (instrument, n) => ({ instrument, notes: Array.from({ length: n }, (_, i) => ({ pitch: 50 + i, start: i * 0.2, duration: 0.15 })) });

async function openPage(page) {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  // Pas d'exemple chargé d'emblée : ces tests donnent leurs propres résultats.
  await page.route('**/data/examples.json', (route) => route.fulfill({ json: { examples: [] } }));
  await page.goto(`${BASE}/`);
  await expect(page.locator('#stage-empty')).toBeVisible();
  await expect(page.locator('#listen')).toBeDisabled();
  return errors;
}

// Comme app.js à la fin d'une analyse : le résultat et le fichier envoyé.
async function sendResults(page, ...list) {
  await page.evaluate((all) => {
    const file = window.testFile || (window.testFile = new File([new Uint8Array(100)], 'morceau.wav', { type: 'audio/wav' }));
    for (const result of all) window.dispatchEvent(new CustomEvent('mubirds:transcription', { detail: { result, file } }));
  }, list);
}

test('un oiseau par instrument, sa partition dessous ; small et medium ; sans erreur', async ({ page }) => {
  const errors = await openPage(page);
  await sendResults(page, fakeResult('small', [PIANO, DRUMS]), fakeResult('medium', [VIOLIN]));
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  await expect(page.locator('#stage-empty')).toBeHidden();
  // Le dernier reçu (medium) : un oiseau, une partition.
  await expect(page.locator('#results input[value="muscriptor-medium"]')).toBeChecked();
  await expect(page.locator('#branch .perch')).toHaveCount(1);
  await expect(page.locator('#scores canvas')).toHaveCount(1);
  await expect(page.locator('#player-info')).toContainText('muscriptor-medium · 4 s · 120 BPM · 1 instrument(s), 1 notes');

  await page.locator('#results input[value="muscriptor-small"]').check();
  await expect(page.locator('#branch .perch')).toHaveCount(2);
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  await expect(page.locator('#scores canvas')).toHaveCount(2);
  // Le nom de l'instrument au survol, pas affiché.
  await expect(page.locator('#branch .perch').first()).toHaveAttribute('title', 'acoustic_piano');
  await expect(page.locator('#scores canvas').nth(1)).toHaveAttribute('title', 'drums');
  // La partition est dessinée (des pixels non transparents).
  const inked = await page.locator('#scores canvas').first().evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n;
  });
  expect(inked).toBeGreaterThan(20);
  await expect(page.locator('#with-original')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('au-delà de 7 instruments : les 7 qui ont le plus de notes', async ({ page }) => {
  const errors = await openPage(page);
  const names = ['flutes', 'violin', 'cello', 'organ', 'trumpet', 'clarinet', 'voice', 'tuba', 'oboe'];
  await sendResults(page, fakeResult('small', names.map((n, i) => track(n, i + 1))));
  await expect(page.locator('#branch .perch')).toHaveCount(7);
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  const shown = await page.evaluate(() => window.mubirdsPlayer.tracks.map((t) => t.track.instrument));
  expect(shown).toEqual(names.slice(2)); // flûtes (1 note) et violon (2) laissés de côté
  await expect(page.locator('#player-info')).toContainText('+ 2 instruments non affichés');
  expect(errors).toEqual([]);
});

test('oiseaux SVG : même nombre, tirés au hasard ; retour aux dessinés', async ({ page }) => {
  const errors = await openPage(page);
  await sendResults(page, fakeResult('small', [PIANO, DRUMS, VIOLIN]));
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  await page.locator('input[name="kind"][value="svg"]').check();
  await expect(page.locator('#branch .perch svg.bird')).toHaveCount(3);
  await expect(page.locator('#scores canvas')).toHaveCount(3);
  await page.locator('input[name="kind"][value="lottie"]').check();
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  await expect(page.locator('#branch .perch')).toHaveCount(3);
  expect(await page.evaluate(() => lottie.getRegisteredAnimations().length)).toBe(3);
  expect(errors).toEqual([]);
});

test('lecture : les oiseaux dansent sur les temps, un clic fait taire un oiseau, arrêt seul à la fin', async ({ page }) => {
  const errors = await openPage(page);
  const hasAudio = await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
  test.skip(!hasAudio, "Pas d'API audio dans ce navigateur de test");
  await sendResults(page, fakeResult('small', [PIANO, DRUMS]));
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  await page.waitForFunction(() => window.Tone, null, { timeout: 15000 }); // chargé sans bloquer la page

  // La batterie se tait avant la lecture : clic sur sa partition.
  await page.locator('#scores canvas').nth(1).click();
  await expect(page.locator('#branch .perch').nth(1)).toHaveClass(/muted/);
  await page.locator('#listen').click();
  await expect(page.locator('#listen')).toHaveText('Arrêter');
  expect(await page.evaluate(() => window.mubirdsPlayer.tracks.map((t) => t.part.mute))).toEqual([false, true]);

  // Temps à 0,5 s, 1 s… : le piano danse (segment beat), la batterie reste au repos.
  await expect.poll(() => page.evaluate(() => window.mubirdsPlayer.beatCount), { timeout: 5000 }).toBeGreaterThanOrEqual(2);
  const frames = await page.evaluate(() => window.mubirdsPlayer.birds.map((b) => b.perch.bird.anim.firstFrame));
  expect(frames).toEqual([61, 0]);

  // Clic sur l'oiseau piano pendant la lecture : il se tait.
  await page.locator('#branch .perch').first().click();
  expect(await page.evaluate(() => window.mubirdsPlayer.tracks[0].part.mute)).toBe(true);
  // Changer de sorte d'oiseaux pendant la lecture : la musique continue.
  await page.locator('input[name="kind"][value="svg"]').check();
  await expect(page.locator('#branch .perch svg.bird')).toHaveCount(2);
  expect(await page.evaluate(() => window.mubirdsPlayer.isPlaying())).toBe(true);
  expect(await page.evaluate(() => window.mubirdsPlayer.tracks.map((t) => !!t.part))).toEqual([true, true]);
  await expect(page.locator('#branch .perch').first()).toHaveClass(/muted/); // l'oiseau muet le reste
  // Le résultat dure 4 s : le lecteur s'arrête seul.
  await expect(page.locator('#listen')).toHaveText('Écouter', { timeout: 8000 });
  expect(await page.evaluate(() => window.mubirdsPlayer.isPlaying())).toBe(false);
  expect(errors).toEqual([]);
});

test('formulaire : choix de la taille du modèle envoyé au serveur', async ({ page }) => {
  // Chromium ne montre pas le corps d'un envoi de fichier : on note, dans la
  // page, le champ « model » du formulaire au moment de l'envoi.
  await page.addInitScript(() => {
    const realFetch = window.fetch;
    window.fetch = (url, options) => {
      if (String(url).endsWith('/api/transcribe')) window.sentModel = options.body.get('model');
      return realFetch(url, options);
    };
  });
  await page.goto(`${BASE}/`);
  await expect(page.locator('input[name="model"][value="small"]')).toBeChecked();
  await page.locator('input[name="model"][value="medium"]').check();
  await page.locator('#file').setInputFiles({ name: 's.wav', mimeType: 'audio/wav', buffer: Buffer.from('RIFF0000WAVE') });
  await page.locator('#rights').check();
  await page.locator('#send').click();
  await expect.poll(() => page.evaluate(() => window.sentModel)).toBe('medium');
});
