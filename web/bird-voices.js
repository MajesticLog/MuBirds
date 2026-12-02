// Voix des oiseaux : de vrais instruments à vent et des percussions,
// enregistrés (VCSL, licence CC0, préparés par tools/fetch_bird_sounds.py),
// joués avec Tone.Sampler, qui transpose la note enregistrée la plus proche.
// Plus une voix « sifflet » synthétisée, et le pic-vert pour la batterie.
// Nécessite Tone.js et sounds.js (soundBus : réverbération et limiteur).
//
// Chaque note est ramenée, par octaves entières, dans la tessiture de la
// voix : une ligne de basse garde sa mélodie, sifflée plus haut.

const BIRD_VOICES = {
  ocarina: { label: { fr: 'Ocarina', en: 'Ocarina' }, volume: -8 },
  'flute-soprano': { label: { fr: 'Flûte soprano', en: 'Soprano recorder' }, volume: -10 },
  'flute-alto': { label: { fr: 'Flûte alto', en: 'Alto recorder' }, volume: -9 },
  glockenspiel: { label: { fr: 'Glockenspiel', en: 'Glockenspiel' }, volume: -12 },
  sifflet: { label: { fr: 'Sifflet', en: 'Whistle' }, volume: -14, synth: true },
};

// --- Espèces : chants d'oiseaux synthétisés --------------------------------
// Chaque note de la partition devient un petit chant centré sur sa hauteur :
// une suite de « cris » (une sinusoïde qui glisse vite d'une hauteur à une
// autre). Le motif dépend de l'espèce et de la durée de la note.
// Un cri : [décalage (s), durée (s), hauteur de départ, hauteur d'arrivée
// (en multiples de la note), force (0 à 1), durée du glissement (s)].

const SPECIES = {
  pinson: {
    label: { fr: 'Pinson', en: 'Chaffinch' },
    range: [74, 96], partials: [1, 0.12], volume: -13, attack: 0.003,
    // Petits cris descendants, d'autant plus nombreux que la note est longue.
    pattern(dur) {
      const n = Math.max(1, Math.min(6, Math.round(dur / 0.09)));
      return Array.from({ length: n }, (_, k) => [k * 0.085, 0.06, 1.3, 0.97, 1 - k * 0.08, 0.06]);
    },
  },
  mesange: {
    label: { fr: 'Mésange', en: 'Tit' },
    range: [76, 96], partials: [1, 0.08], volume: -13, attack: 0.003,
    // « Ti-tu » : la note, puis un écho plus grave ; répété si la note est longue.
    pattern(dur) {
      const out = [];
      for (let t = 0; t < Math.max(dur, 0.2); t += 0.3) {
        out.push([t, 0.08, 1.05, 1, 1, 0.03], [t + 0.12, 0.1, 0.86, 0.84, 0.75, 0.05]);
      }
      return out;
    },
  },
  merle: {
    label: { fr: 'Merle', en: 'Blackbird' },
    range: [67, 91], partials: [1, 0.25, 0.08], volume: -12, attack: 0.012,
    vibrato: [7, 0.035],
    // Un sifflement flûté qui monte sur la note, puis tient avec un vibrato.
    pattern(dur) { return [[0, Math.min(Math.max(dur, 0.12), 1.6), 0.88, 1, 1, 0.07]]; },
  },
  canari: {
    label: { fr: 'Canari', en: 'Canary' },
    range: [74, 98], partials: [1, 0.1], volume: -15, attack: 0.002,
    // Un trille rapide : la note répétée vite, avec un léger battement.
    pattern(dur) {
      const step = 0.05;
      const n = Math.max(1, Math.min(24, Math.round(dur / step)));
      return Array.from({ length: n }, (_, k) => [k * step, 0.038, k % 2 ? 1.06 : 1.1, k % 2 ? 1 : 1.03, 0.9, 0.02]);
    },
  },
  hibou: {
    label: { fr: 'Hibou', en: 'Owl' },
    range: [55, 76], partials: [1, 0.35, 0.1], volume: -9, attack: 0.04,
    // Un « hou » doux qui retombe un peu.
    pattern(dur) { return [[0, Math.min(Math.max(dur, 0.18), 1.2), 1.02, 0.96, 1, Math.min(Math.max(dur, 0.18), 1.2)]]; },
  },
};

// Une voix d'espèce : 16 petits synthétiseurs utilisés chacun quand il est libre.
function makeSpecies(name, out) {
  const sp = SPECIES[name];
  const vibrato = sp.vibrato ? new Tone.Vibrato(sp.vibrato[0], sp.vibrato[1]).connect(out) : null;
  const target = vibrato || out;
  const voices = Array.from({ length: 16 }, () => new Tone.Synth({
    oscillator: { type: 'custom', partials: sp.partials },
    envelope: { attack: sp.attack, decay: 0.05, sustain: 0.85, release: 0.05 },
    volume: sp.volume,
  }).connect(target));
  const busyUntil = voices.map(() => 0);
  return {
    play(time, note) {
      const freq = Tone.Frequency(foldPitch(note.pitch, sp.range), 'midi').toFrequency();
      for (const [offset, len, from, to, force, glide] of sp.pattern(note.duration)) {
        const t = time + offset;
        let k = busyUntil.findIndex((end) => end <= t);
        if (k < 0) k = busyUntil.indexOf(Math.min(...busyUntil));
        busyUntil[k] = t + len + 0.08;
        const synth = voices[k];
        synth.frequency.cancelScheduledValues(t);
        synth.triggerAttackRelease(freq * from, len, t, force);
        synth.frequency.exponentialRampToValueAtTime(freq * to, t + Math.min(glide, len));
      }
    },
    dispose() { voices.forEach((v) => v.dispose()); if (vibrato) vibrato.dispose(); },
  };
}

// Voix proposée pour chaque famille d'instruments (voir FAMILY dans sounds.js).
const VOICE_FOR_FAMILY = {
  piano: 'mesange', epiano: 'mesange', mallet: 'mesange', organ: 'merle',
  pluck: 'pinson', bass: 'hibou', strings: 'merle', brass: 'canari',
  reed: 'canari', flute: 'merle', lead: 'pinson', pad: 'merle', timpani: 'hibou',
};

function defaultVoice(instrument) {
  if (instrument === 'drums') return 'pic-vert';
  return VOICE_FOR_FAMILY[FAMILY[instrument] || 'piano'] || 'sifflet';
}

let voiceIndex = null; // contenu de sounds/voices.json
async function loadVoiceIndex(base = '') {
  if (!voiceIndex) voiceIndex = await (await fetch(`${base}sounds/voices.json`)).json();
  return voiceIndex;
}

// Tessiture d'une voix : de sa note enregistrée la plus grave à la plus aiguë,
// deux demi-tons de marge de chaque côté. Le sifflet : d'un sol 5 à un sol 7.
function voiceRange(name) {
  if (BIRD_VOICES[name].synth) return [79, 103];
  const midi = Object.keys(voiceIndex[name]).map((n) => Tone.Frequency(n).toMidi());
  return [Math.min(...midi) - 2, Math.max(...midi) + 2];
}

// Ramène une hauteur dans [lo, hi] par octaves entières.
function foldPitch(pitch, [lo, hi]) {
  let p = pitch;
  while (p < lo) p += 12;
  while (p > hi && p - 12 >= lo) p -= 12;
  return p;
}

// Crée une voix. Renvoie { loaded (promesse), play(time, note), dispose() }.
async function makeBirdVoice(name, base = '') {
  await loadVoiceIndex(base);
  const out = soundBus();
  if (name === 'pic-vert') return makeWoodpecker(out, base);
  if (SPECIES[name]) return makeSpecies(name, out);
  if (BIRD_VOICES[name].synth) return makeWhistle(out);

  const range = voiceRange(name);
  const sampler = new Tone.Sampler({
    urls: voiceIndex[name],
    baseUrl: `${base}sounds/${name}/`,
    release: 0.25,
    volume: BIRD_VOICES[name].volume,
  }).connect(out);
  await Tone.loaded();
  return {
    play(time, note) {
      const pitch = foldPitch(note.pitch, range);
      const dur = Math.min(Math.max(note.duration, 0.09), 2.2);
      sampler.triggerAttackRelease(Tone.Frequency(pitch, 'midi').toNote(), dur, time);
    },
    dispose() { sampler.dispose(); },
  };
}

// Le sifflet : une sinusoïde, attaque très courte, et une petite montée de
// hauteur au début de chaque note (comme un oiseau qui « glisse » sur la note).
// Huit voix jouées à tour de rôle, avec un léger vibrato.
function makeWhistle(out) {
  const vibrato = new Tone.Vibrato(6, 0.06).connect(out);
  const voices = Array.from({ length: 8 }, () => new Tone.Synth({
    oscillator: { type: 'sine' },
    envelope: { attack: 0.008, decay: 0.08, sustain: 0.7, release: 0.12 },
    volume: BIRD_VOICES.sifflet.volume,
  }).connect(vibrato));
  const busyUntil = voices.map(() => 0); // fin de la dernière note de chaque voix
  const range = voiceRange('sifflet');
  return {
    play(time, note) {
      // Une voix libre à cet instant (sinon celle qui se libère le plus tôt).
      let k = busyUntil.findIndex((end) => end <= time);
      if (k < 0) k = busyUntil.indexOf(Math.min(...busyUntil));
      const synth = voices[k];
      const freq = Tone.Frequency(foldPitch(note.pitch, range), 'midi').toFrequency();
      const dur = Math.min(Math.max(note.duration, 0.08), 2);
      busyUntil[k] = time + dur + 0.15;
      // Annule ce qui était prévu plus tard sur cette voix : Tone.js refuse
      // une automatisation placée avant une autre déjà programmée.
      synth.frequency.cancelScheduledValues(time);
      // La note part un peu en dessous (la note est fixée par triggerAttackRelease)…
      synth.triggerAttackRelease(freq * 0.93, dur, time);
      // … et monte jusqu'à sa vraie hauteur en 50 ms.
      synth.frequency.exponentialRampToValueAtTime(freq, time + 0.05);
    },
    dispose() { voices.forEach((v) => v.dispose()); vibrato.dispose(); },
  };
}

// Le pic-vert : la batterie jouée sur des bois (et une cymbale-sifflet).
// Grosse caisse → tambour à fente grave ; caisse claire → woodblock ;
// charleston → claves ; toms → tambour à fente aigu ; cymbales → sifflet à bille.
async function makeWoodpecker(out, base) {
  const files = voiceIndex['pic-vert'];
  const players = new Tone.Players(
    Object.fromEntries(Object.entries(files).map(([k, f]) => [k, `${base}sounds/pic-vert/${f}`])),
  ).connect(out);
  players.volume.value = -8;
  await Tone.loaded();
  const levels = { kick: 0, tom: -3, snare: -4, hat: -14, cymbal: -12 };
  for (const [k, db] of Object.entries(levels)) players.player(k).volume.value = db;
  const TOMS = new Set([41, 43, 45, 47, 48, 50]);
  const CYMBALS = new Set([49, 51, 52, 53, 55, 57, 59]);
  const last = {}; // dernier instant de chaque son : deux frappes identiques au même instant n'en font qu'une
  return {
    play(time, note) {
      const p = note.pitch;
      const key = p === 35 || p === 36 ? 'kick' : (p === 42 || p === 44 || p === 46) ? 'hat'
        : CYMBALS.has(p) ? 'cymbal' : TOMS.has(p) ? 'tom' : 'snare';
      if (last[key] !== undefined && time - last[key] < 0.01) return;
      last[key] = time;
      players.player(key).start(time);
    },
    dispose() { players.dispose(); },
  };
}
