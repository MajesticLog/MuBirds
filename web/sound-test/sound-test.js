// Page d'écoute des voix d'oiseaux (bird-voices.js).
// Le son ne démarre qu'après un clic (règle des navigateurs, et de l'iPhone).

const BASE = '../';
const statusEl = document.getElementById('status');
const voicesEl = document.getElementById('voices');
const exampleSelect = document.getElementById('example');
const sizeSelect = document.getElementById('size');
const playBtn = document.getElementById('play');
const tracksEl = document.getElementById('tracks');
const originalEl = document.getElementById('original');

const voices = {}; // voix déjà chargées, par nom
async function voice(name) {
  await Tone.start();
  if (!voices[name]) {
    statusEl.textContent = 'Chargement des sons…';
    voices[name] = name === 'instrument' ? null : await makeBirdVoice(name, BASE);
    statusEl.textContent = '';
  }
  return voices[name];
}

// Joue une suite de notes [hauteur MIDI, début (temps), durée (temps)] à 120 BPM.
async function playNotes(name, notes) {
  const v = await voice(name);
  const now = Tone.now() + 0.1;
  const beat = 0.5;
  for (const [pitch, at, len] of notes) v.play(now + at * beat, { pitch, start: at * beat, duration: len * beat });
}

const MELODY = [[67, 0, 0.5], [72, 0.5, 0.5], [76, 1, 0.5], [79, 1.5, 1], [76, 2.5, 0.5], [74, 3, 0.5], [72, 3.5, 0.5], [74, 4, 0.25], [76, 4.25, 0.25], [72, 4.5, 1.5]];
const BASS = [[36, 0, 1], [43, 1, 1], [41, 2, 1], [38, 3, 0.5], [40, 3.5, 0.5], [36, 4, 2]];

// Les espèces (chants synthétisés) d'abord, puis les instruments enregistrés.
const ALL_VOICES = [
  ...Object.entries(SPECIES).map(([name, sp]) => [name, sp.label.fr, 'espèce : chant synthétisé']),
  ...Object.entries(BIRD_VOICES).map(([name, v]) => [name, v.label.fr, v.synth ? 'instrument synthétisé' : 'instrument enregistré (VCSL)']),
];
for (const [name, label, kind] of ALL_VOICES) {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `<b>${label}</b>
    <button class="btn" type="button" data-play="melody">Mélodie</button>
    <button class="btn" type="button" data-play="bass">Basse</button>
    <small>${kind}</small>`;
  row.querySelector('[data-play="melody"]').addEventListener('click', () => playNotes(name, MELODY));
  row.querySelector('[data-play="bass"]').addEventListener('click', () => playNotes(name, BASS));
  voicesEl.appendChild(row);
}

// Un petit rythme de batterie (notation General MIDI).
document.getElementById('beat').addEventListener('click', async () => {
  const v = await voice('pic-vert');
  const now = Tone.now() + 0.1;
  const step = 0.125; // doubles croches à 120 BPM
  for (let i = 0; i < 32; i++) {
    const hits = [];
    if (i % 8 === 0 || i === 22) hits.push(36);
    if (i % 8 === 4) hits.push(38);
    if (i % 2 === 0) hits.push(42);
    if (i === 28 || i === 30) hits.push(45);
    if (i === 0) hits.push(49);
    for (const pitch of hits) v.play(now + i * step, { pitch, start: 0, duration: 0 });
  }
});

// --- Sur un vrai morceau --------------------------------------------------

let examples = [];
let result = null;
let choices = []; // voix choisie pour chaque piste
let parts = [];
let playing = false;

async function loadExamples() {
  examples = (await (await fetch(`${BASE}data/examples.json`)).json()).examples;
  exampleSelect.innerHTML = examples.map((e) => `<option value="${e.id}">${e.title}</option>`).join('');
  await loadResult();
}

async function loadResult() {
  stop();
  const example = examples.find((e) => e.id === exampleSelect.value);
  result = await (await fetch(BASE + example.results[sizeSelect.value])).json();
  originalEl.src = BASE + example.audio;
  choices = result.tracks.map((t) => defaultVoice(t.instrument));
  tracksEl.innerHTML = '';
  result.tracks.forEach((t, i) => {
    const row = document.createElement('div');
    row.className = 'row';
    const labelOf = (v) => (v === 'instrument' ? 'Instrument (son actuel)' : v === 'pic-vert' ? 'Pic-vert'
      : (SPECIES[v] || BIRD_VOICES[v]).label.fr);
    const options = (t.instrument === 'drums' ? ['pic-vert'] : [...Object.keys(SPECIES), ...Object.keys(BIRD_VOICES)]).concat('instrument')
      .map((v) => `<option value="${v}"${v === choices[i] ? ' selected' : ''}>${labelOf(v)}</option>`).join('');
    row.innerHTML = `<b>${t.instrument}</b><small>${t.notes.length} notes</small><select>${options}</select>`;
    row.querySelector('select').addEventListener('change', (e) => { choices[i] = e.target.value; if (playing) { stop(); play(); } });
    tracksEl.appendChild(row);
  });
}

async function play() {
  await Tone.start();
  statusEl.textContent = 'Chargement des sons…';
  const sounds = await Promise.all(result.tracks.map((t, i) => (choices[i] === 'instrument'
    ? makeInstrument(t.instrument) : makeBirdVoice(choices[i], BASE))));
  statusEl.textContent = '';
  const transport = Tone.getTransport();
  transport.stop();
  transport.position = 0;
  parts = result.tracks.map((t, i) => {
    const part = new Tone.Part((time, note) => sounds[i].play(time, note), t.notes.map((n) => [n.start, n]));
    part.start(0);
    return { part, sound: sounds[i] };
  });
  transport.scheduleOnce(() => Tone.getDraw().schedule(stop, Tone.now()), result.duration + 0.5);
  transport.start();
  if (document.getElementById('with-original').checked) { originalEl.currentTime = 0; originalEl.play(); }
  playing = true;
  playBtn.textContent = 'Arrêter';
  playBtn.classList.add('on');
}

function stop() {
  if (!window.Tone) return;
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel();
  for (const { part, sound } of parts) { part.dispose(); sound.dispose(); }
  parts = [];
  originalEl.pause();
  playing = false;
  playBtn.textContent = 'Écouter';
  playBtn.classList.remove('on');
}

playBtn.addEventListener('click', () => (playing ? stop() : play()));
exampleSelect.addEventListener('change', loadResult);
sizeSelect.addEventListener('change', loadResult);
loadExamples();
