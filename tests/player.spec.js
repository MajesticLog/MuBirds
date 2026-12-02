// Tests du lecteur provisoire (web/player.js).
// MuScriptor n'est pas installé en local : on donne au lecteur un petit
// résultat fabriqué ici, au format du serveur. Ces notes n'existent que dans
// ce test.
const { test, expect } = require('@playwright/test');

const BASE = 'http://127.0.0.1:7860';

function fakeResult(size, tracks) {
  return {
    duration: 4, trimmed: false, model: `muscriptor-${size}`,
    bpm: 120, steady: true, beats: [0.5, 1, 1.5, 2], downbeats: [0.5], beats_per_bar: 4,
    tracks, timing: { beats_seconds: 1, notes_seconds: 9 },
  };
}
const PIANO = { instrument: 'acoustic_piano', notes: [{ pitch: 60, start: 0.1, duration: 0.4 }, { pitch: 64, start: 0.6, duration: 0.4 }] };
const DRUMS = { instrument: 'drums', notes: [{ pitch: 36, start: 0.1, duration: 0 }, { pitch: 42, start: 0.1, duration: 0 }, { pitch: 42, start: 0.35, duration: 0 }] };
const VIOLIN = { instrument: 'violin', notes: [{ pitch: 76, start: 0.2, duration: 1 }] };

async function openWithResults(page) {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${BASE}/`);
  await expect(page.locator('#player')).toBeHidden();
  // Comme app.js à la fin d'une analyse : le résultat et le fichier envoyé.
  await page.evaluate(([small, medium]) => {
    const file = new File([new Uint8Array(100)], 'morceau.wav', { type: 'audio/wav' });
    const send = (result) => window.dispatchEvent(new CustomEvent('mubirds:transcription', { detail: { result, file } }));
    send(small);
    send(medium);
  }, [fakeResult('small', [PIANO, DRUMS]), fakeResult('medium', [VIOLIN])]);
  return errors;
}

test('lecteur : résultats small et medium, choix, pistes, sans erreur', async ({ page }) => {
  const errors = await openWithResults(page);
  await expect(page.locator('#player')).toBeVisible();
  // Le dernier reçu (medium) est affiché ; les deux sont proposés.
  await expect(page.locator('#results input')).toHaveCount(2);
  await expect(page.locator('#results input[value="muscriptor-medium"]')).toBeChecked();
  await expect(page.locator('#player-info')).toContainText('muscriptor-medium');
  await expect(page.locator('#player-info')).toContainText('120 BPM');
  await expect(page.locator('#tracks li')).toHaveCount(1);
  await expect(page.locator('#tracks')).toContainText('violin');

  await page.locator('#results input[value="muscriptor-small"]').check();
  await expect(page.locator('#player-info')).toContainText('muscriptor-small · 4 s · 120 BPM · 2 instrument(s), 5 notes · analyse 10 s');
  await expect(page.locator('#tracks li')).toHaveCount(2);
  await expect(page.locator('#with-original')).toBeEnabled();
  expect(await page.locator('#original').getAttribute('src')).toMatch(/^blob:/);
  expect(errors).toEqual([]);
});

test('lecteur : lecture, instrument coupé, arrêt à la fin', async ({ page }) => {
  const errors = await openWithResults(page);
  const hasAudio = await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
  test.skip(!hasAudio, "Pas d'API audio dans ce navigateur de test");
  await page.waitForFunction(() => window.Tone, null, { timeout: 15000 }); // chargé sans bloquer la page

  await page.locator('#results input[value="muscriptor-small"]').check();
  await page.locator('#tracks input[data-track="1"]').uncheck(); // batterie coupée avant lecture
  await page.locator('#listen').click();
  await expect(page.locator('#listen')).toHaveText('Arrêter');
  expect(await page.evaluate(() => window.mubirdsPlayer.voices.map((v) => v.part.mute))).toEqual([false, true]);
  // Couper le piano pendant la lecture.
  await page.locator('#tracks input[data-track="0"]').uncheck();
  expect(await page.evaluate(() => window.mubirdsPlayer.voices[0].part.mute)).toBe(true);
  // Le résultat dure 4 s : le lecteur s'arrête seul.
  await expect(page.locator('#listen')).toHaveText('Écouter', { timeout: 8000 });
  expect(await page.evaluate(() => window.mubirdsPlayer.isPlaying())).toBe(false);
  expect(await page.evaluate(() => window.mubirdsPlayer.voices.length)).toBe(0);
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
