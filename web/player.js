// Lecteur provisoire (début de la phase 2) : rejoue les notes renvoyées par
// MuScriptor avec des sons simples, pour entendre ce que le modèle a compris.
// Les oiseaux et le sifflement viendront plus tard.
//
// Il reçoit les résultats par l'évènement « mubirds:transcription » (voir
// app.js) et garde le dernier résultat de chaque taille de modèle, pour
// pouvoir comparer small et medium sur le même morceau.

const playerEl = document.getElementById('player');
const infoEl = document.getElementById('player-info');
const resultsEl = document.getElementById('results');
const tracksEl = document.getElementById('tracks');
const listenBtn = document.getElementById('listen');
const withOriginal = document.getElementById('with-original');
const originalEl = document.getElementById('original');

const results = {}; // { 'muscriptor-small': résultat, 'muscriptor-medium': résultat }
let currentFile = null; // le morceau envoyé (reste dans le navigateur)
let current = null; // résultat affiché
let voices = []; // { part, synths } par piste
let playing = false;
let endId = null;

// --- Réception des résultats -------------------------------------------------

window.addEventListener('mubirds:transcription', (event) => {
  const { result, file } = event.detail;
  // Nouveau morceau : on oublie les résultats de l'ancien.
  if (file && file !== currentFile) {
    for (const key of Object.keys(results)) delete results[key];
    currentFile = file;
    if (originalEl.src) URL.revokeObjectURL(originalEl.src);
    originalEl.src = URL.createObjectURL(file);
  }
  results[result.model] = result;
  withOriginal.disabled = !currentFile;
  playerEl.hidden = false;
  renderResultChoice(result.model);
  show(result.model);
});

function renderResultChoice(selected) {
  resultsEl.innerHTML = '';
  for (const key of Object.keys(results).sort().reverse()) { // small avant medium
    const label = document.createElement('label');
    label.innerHTML = `<input type="radio" name="result" value="${key}"${key === selected ? ' checked' : ''}> ${key.replace('muscriptor-', '')}`;
    label.querySelector('input').addEventListener('change', () => show(key));
    resultsEl.appendChild(label);
  }
}

// --- Affichage d'un résultat -------------------------------------------------

function show(key) {
  if (playing) stop();
  current = results[key];
  const r = current;
  const total = r.tracks.reduce((sum, t) => sum + t.notes.length, 0);
  const tempo = r.bpm ? `${Math.round(r.bpm)} BPM${r.steady === false ? ' (irrégulier)' : ''}` : 'tempo non trouvé';
  const timing = r.timing ? ` · analyse ${Math.round(r.timing.beats_seconds + r.timing.notes_seconds)} s` : '';
  infoEl.textContent = `${r.model} · ${r.duration} s · ${tempo} · ${r.tracks.length} instrument(s), ${total} notes${timing}`;

  tracksEl.innerHTML = '';
  r.tracks.forEach((track, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<label><input type="checkbox" checked data-track="${i}"> ${track.instrument}</label>
      <span class="small">${track.notes.length} notes</span>`;
    li.querySelector('input').addEventListener('change', (e) => {
      if (voices[i]) voices[i].part.mute = !e.target.checked;
    });
    tracksEl.appendChild(li);
  });
  disposeVoices();
}

// --- Le son (Tone.js) ----------------------------------------------------------

// Un son par piste : triangle pour les instruments à hauteur, grosse caisse
// et souffle court pour la batterie (notation General MIDI : 35 et 36 = grosse caisse).
function makeSynths(track) {
  if (track.instrument === 'drums') {
    return {
      kick: guard(new Tone.MembraneSynth({ volume: -8 }).toDestination()),
      hit: guard(new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.05, sustain: 0 }, volume: -24 }).toDestination()),
    };
  }
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.005, decay: 0.1, sustain: 0.3, release: 0.2 },
    volume: -16,
  }).toDestination();
  synth.maxPolyphony = 64;
  return { synth };
}

// Un instrument à une seule voix refuse deux notes au même instant : on
// décale la seconde d'une milliseconde.
function guard(mono) {
  let last = -1;
  return {
    node: mono,
    trigger(time, ...args) {
      const t = Math.max(time, last + 0.001);
      last = t;
      mono.triggerAttackRelease(...args, t);
    },
  };
}

function buildVoices() {
  disposeVoices();
  voices = current.tracks.map((track, i) => {
    const synths = makeSynths(track);
    const part = new Tone.Part((time, note) => {
      const dur = Math.max(note.duration, 0.05);
      if (synths.synth) {
        synths.synth.triggerAttackRelease(Tone.Frequency(note.pitch, 'midi').toFrequency(), dur, time);
      } else if (note.pitch === 35 || note.pitch === 36) {
        synths.kick.trigger(time, 'C1', '16n');
      } else {
        synths.hit.trigger(time, '32n');
      }
    }, track.notes.map((n) => [n.start, n]));
    part.start(0);
    const box = tracksEl.querySelector(`input[data-track="${i}"]`);
    part.mute = box ? !box.checked : false;
    return { part, synths };
  });
}

function disposeVoices() {
  for (const { part, synths } of voices) {
    part.dispose();
    for (const s of Object.values(synths)) (s.node || s).dispose();
  }
  voices = [];
}

async function play() {
  if (!window.AudioContext && !window.webkitAudioContext) {
    infoEl.textContent = "Le son n'est pas disponible dans ce navigateur.";
    return;
  }
  if (!window.Tone) {
    infoEl.textContent = 'Le son se charge encore. Réessaie dans un instant.';
    return;
  }
  // Dans le clic : sur iPhone, le son n'est autorisé qu'après un geste.
  await Tone.start();
  const transport = Tone.getTransport();
  transport.stop();
  transport.position = 0;
  buildVoices();
  endId = transport.scheduleOnce((time) => Tone.getDraw().schedule(stop, time), current.duration + 0.5);
  transport.start();
  if (withOriginal.checked && currentFile) {
    originalEl.currentTime = 0;
    originalEl.play();
  }
  playing = true;
  listenBtn.textContent = 'Arrêter';
}

function stop() {
  const transport = Tone.getTransport();
  transport.stop();
  if (endId !== null) transport.clear(endId);
  endId = null;
  originalEl.pause();
  disposeVoices();
  playing = false;
  listenBtn.textContent = 'Écouter';
}

listenBtn.addEventListener('click', () => (playing ? stop() : play()));
// Le morceau original peut être coupé ou remis pendant la lecture.
withOriginal.addEventListener('change', () => {
  if (!playing) return;
  if (withOriginal.checked) {
    originalEl.currentTime = Tone.getTransport().seconds;
    originalEl.play();
  } else {
    originalEl.pause();
  }
});

// Accès pour les tests automatiques (Playwright).
window.mubirdsPlayer = {
  get voices() { return voices; },
  get current() { return current; },
  isPlaying: () => playing,
};
