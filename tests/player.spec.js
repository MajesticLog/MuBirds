// Tests du lecteur (web/player.js) et de l'analyse (l'œuf, web/app.js).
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
  await page.goto(`${BASE}/`);
  await expect(page.locator('#scene-birds')).toBeHidden();
  return errors;
}

// Comme app.js à la fin d'une analyse : le résultat et le fichier envoyé.
async function sendResults(page, ...list) {
  await page.evaluate((all) => {
    const file = window.testFile || (window.testFile = new File([new Uint8Array(100)], 'morceau.wav', { type: 'audio/wav' }));
    for (const result of all) window.dispatchEvent(new CustomEvent('mubirds:transcription', { detail: { result, file } }));
  }, list);
}

test('un oiseau par instrument, sa partition dessous ; le robot passe de small à medium', async ({ page }) => {
  const errors = await openPage(page);
  await sendResults(page, fakeResult('small', [PIANO, DRUMS]), fakeResult('medium', [VIOLIN]));
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  await expect(page.locator('#scene-birds')).toBeVisible();
  // Le robot est sur small : c'est le résultat small qui s'affiche.
  await expect(page.locator('#perches .perch')).toHaveCount(2);
  await expect(page.locator('#scores canvas')).toHaveCount(2);
  await expect(page.locator('#player-info')).toHaveText('small · 120 BPM · 2 instruments');
  // Le nom de l'instrument au survol, pas affiché.
  await expect(page.locator('#perches .perch').first()).toHaveAttribute('title', 'acoustic_piano');
  await expect(page.locator('#scores canvas').nth(1)).toHaveAttribute('title', 'drums');
  // La partition est dessinée (des pixels non transparents).
  const inked = await page.locator('#scores canvas').first().evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n;
  });
  expect(inked).toBeGreaterThan(20);

  await page.locator('#model-btn').click();
  await expect(page.locator('#player-info')).toHaveText('medium · 120 BPM · 1 instrument');
  await expect(page.locator('#perches .perch')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('au-delà de 7 instruments : les 7 qui ont le plus de notes', async ({ page }) => {
  const errors = await openPage(page);
  const names = ['flutes', 'violin', 'cello', 'organ', 'trumpet', 'clarinet', 'voice', 'tuba', 'oboe'];
  await sendResults(page, fakeResult('small', names.map((n, i) => track(n, i + 1))));
  await expect(page.locator('#perches .perch')).toHaveCount(7);
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  const shown = await page.evaluate(() => window.mubirdsPlayer.tracks.map((t) => t.track.instrument));
  expect(shown).toEqual(names.slice(2)); // flûtes (1 note) et violon (2) laissés de côté
  await expect(page.locator('#player-info')).toContainText('9 instruments (+ 2 non affichés)');
  expect(errors).toEqual([]);
});

test('oiseaux SVG seulement : ni bouton de style, ni lottie-web', async ({ page }) => {
  const errors = await openPage(page);
  await expect(page.locator('#kind-btn')).toHaveCount(0);
  await sendResults(page, fakeResult('small', [PIANO, DRUMS, VIOLIN]));
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  await expect(page.locator('#perches .perch svg.bird')).toHaveCount(3);
  await expect(page.locator('#scores canvas')).toHaveCount(3);
  expect(await page.evaluate(() => typeof window.lottie)).toBe('undefined');
  expect(errors).toEqual([]);
});

test('chaque oiseau tient l’instrument de sa partition, tourné du côté où il regarde', async ({ page }) => {
  const errors = await openPage(page);
  await sendResults(page, fakeResult('small', [PIANO, DRUMS, VIOLIN, track('instrument_inconnu', 3)]));
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  // Instrument inconnu : pas de dessin, l'oiseau chante seul.
  await expect(page.locator('#perches .perch')).toHaveCount(4);
  const arts = await page.locator('#perches .perch').evaluateAll((els) => els.map((el) => el.querySelector('.instrument')?.dataset.art || null));
  expect(arts).toEqual(['piano', 'drums', 'violin', null]);
  // L'instrument est du côté où l'oiseau regarde (vers le centre : à droite pour le 1er, à gauche pour le dernier).
  const sides = await page.locator('#perches .instrument').evaluateAll((els) => els.map((el) => el.classList.contains('left') ? 'left' : 'right'));
  expect(sides[0]).toBe('right');
  expect(sides[2]).toBe('left');
  expect(errors).toEqual([]);
});

test('un oiseau ne danse que pendant les temps où sa partition a des notes', async ({ page }) => {
  await openPage(page);
  const r = await page.evaluate(() => {
    // Notes de 0 à 1 s, puis de 3 à 3,2 s.
    const spans = [[0, 1], [3, 3.2]];
    const p = window.mubirdsPlayer.playsBetween;
    return [p(spans, 0.5, 1), p(spans, 1, 1.5), p(spans, 2, 2.5), p(spans, 2.9, 3.4), p(spans, 3.5, 4)];
  });
  expect(r).toEqual([true, false, false, true, false]);
});

test('lecture : danse sur les temps, clic pour faire taire, arrêt seul', async ({ page }) => {
  const errors = await openPage(page);
  const hasAudio = await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
  test.skip(!hasAudio, "Pas d'API audio dans ce navigateur de test");
  // Le violon joue de 0,2 à 1,2 s seulement, le piano jusqu'à 1 s, la batterie jusqu'à 1 s.
  await sendResults(page, fakeResult('small', [PIANO, DRUMS, VIOLIN]));
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  // On note le dernier ordre reçu par chaque oiseau (beat ou idle) pour savoir s'il danse.
  await page.evaluate(() => {
    window.lastOrder = [];
    window.mubirdsPlayer.birds.forEach((b, i) => {
      const bird = b.perch.bird;
      window.lastOrder[i] = 'idle';
      const beat = bird.beat.bind(bird);
      const idle = bird.idle.bind(bird);
      bird.beat = (bpm) => { window.lastOrder[i] = 'beat'; beat(bpm); };
      bird.idle = () => { window.lastOrder[i] = 'idle'; idle(); };
    });
  });
  await page.waitForFunction(() => window.Tone, null, { timeout: 15000 }); // chargé sans bloquer la page

  // La batterie se tait avant la lecture : clic sur sa partition.
  await page.locator('#scores canvas').nth(1).click();
  await expect(page.locator('#perches .perch').nth(1)).toHaveClass(/muted/);
  await page.locator('#listen').click();
  await expect(page.locator('#listen')).toHaveClass(/playing/);
  expect(await page.evaluate(() => window.mubirdsPlayer.tracks.map((t) => t.part.mute))).toEqual([false, true, false]);

  // Temps à 0,5 s : le piano et le violon dansent, la batterie muette reste au repos.
  await expect.poll(() => page.evaluate(() => window.mubirdsPlayer.beatCount), { timeout: 5000 }).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => window.lastOrder)).toEqual(['beat', 'idle', 'beat']);
  // Après 1,5 s plus personne ne joue : retour au repos sans arrêter la musique.
  await expect.poll(() => page.evaluate(() => window.lastOrder), { timeout: 5000 }).toEqual(['idle', 'idle', 'idle']);
  expect(await page.evaluate(() => window.mubirdsPlayer.isPlaying())).toBe(true);
  await expect(page.locator('#perches .perch').nth(1)).toHaveClass(/muted/);
  // Le résultat dure 4 s : le lecteur s'arrête seul.
  await expect(page.locator('#listen')).not.toHaveClass(/playing/, { timeout: 8000 });
  expect(await page.evaluate(() => window.mubirdsPlayer.isPlaying())).toBe(false);
  expect(errors).toEqual([]);
});

test('analyse : l’animation du modèle, la file d’attente puis un bloc par morceau de 5 s, puis les oiseaux', async ({ page }) => {
  const errors = await openPage(page);
  // Serveur simulé : en attente, puis 2 sur 4 (le temps de regarder l'animation), puis fini.
  let calls = 0;
  let finished = false;
  const state = () => (calls++ === 0 ? { status: 'waiting', position: 1 }
    : finished ? { status: 'done', position: 0, result: fakeResult('small', [PIANO]) }
      : { status: 'running', position: 0, progress: [2, 4] });
  await page.route('**/api/transcribe', (route) => route.fulfill({ status: 202, json: { job: 'abc', status: 'waiting', position: 1 } }));
  await page.route('**/api/jobs/abc', (route) => route.fulfill({ json: { job: 'abc', ...state() } }));

  await page.locator('#open-upload').click();
  await page.locator('#file').setInputFiles({ name: 's.wav', mimeType: 'audio/wav', buffer: Buffer.from('RIFF0000WAVE') });
  await page.locator('#rights').check();
  await page.locator('#send').click();
  await expect(page.locator('#analysis')).toBeVisible();
  await expect(page.locator('#analysis-detail')).toHaveText('Ton morceau est le prochain.');
  await expect(page.locator('#analysis-detail')).toHaveText('2 sur 4 morceaux de 5 secondes', { timeout: 5000 });
  await expect(page.locator('#model-anim .block')).toHaveCount(4);
  await expect(page.locator('#model-anim .block.done')).toHaveCount(2);
  // La boucle passe par les 4 phases ; le zoom se fait sur le bloc en cours (le 3e).
  for (const phase of ['cut', 'focus', 'split']) {
    await expect(page.locator('#model-anim')).toHaveAttribute('data-phase', phase, { timeout: 8000 });
  }
  await expect(page.locator('#model-anim .block.current')).toHaveCount(1);
  expect(await page.locator('#model-anim .block').evaluateAll((els) => els.findIndex((e) => e.classList.contains('current')))).toBe(2);
  await expect(page.locator('#model-anim .lane')).toHaveCount(4);
  finished = true;
  await expect(page.locator('#scene-birds')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#analysis')).toBeHidden();
  await expect(page.locator('#perches .perch')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('formulaire : la taille choisie avec l’interrupteur est envoyée au serveur', async ({ page }) => {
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
  await expect(page.locator('#model-btn')).toHaveAttribute('data-size', 'small');
  await page.locator('#model-btn').click();
  await page.locator('#open-upload').click();
  await page.locator('#file').setInputFiles({ name: 's.wav', mimeType: 'audio/wav', buffer: Buffer.from('RIFF0000WAVE') });
  await page.locator('#rights').check();
  await page.locator('#send').click();
  await expect.poll(() => page.evaluate(() => window.sentModel)).toBe('medium');
});

test('bulle d’aide : une fois, au début de la première écoute ; disparaît au clic, ne revient pas', async ({ page }) => {
  const errors = await openPage(page);
  const hasAudio = await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
  test.skip(!hasAudio, "Pas d'API audio dans ce navigateur de test");
  const longer = { instrument: 'acoustic_piano', notes: Array.from({ length: 12 }, (_, i) => ({ pitch: 60 + i, start: i * 0.5, duration: 0.4 })) };
  await sendResults(page, fakeResult('small', [longer, VIOLIN], 7));
  await expect(page.locator('#listen')).toBeEnabled({ timeout: 15000 });
  await page.waitForFunction(() => window.Tone, null, { timeout: 15000 });
  await expect(page.locator('#bird-hint')).toBeHidden();
  await page.locator('#listen').click();
  await expect(page.locator('#bird-hint')).toBeVisible({ timeout: 4000 });
  await expect(page.locator('#bird-hint')).toHaveText(/oiseau pour le faire taire/);
  await page.locator('#perches .perch').first().click();
  await expect(page.locator('#bird-hint')).toBeHidden();
  // Nouvelle écoute : la bulle ne revient pas.
  await page.locator('#listen').click();
  await page.locator('#listen').click();
  await page.waitForTimeout(2600);
  await expect(page.locator('#bird-hint')).toBeHidden();
  expect(errors).toEqual([]);
});
