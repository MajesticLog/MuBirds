// Sons provisoires (en attendant le sifflement des oiseaux) : un timbre par
// famille d'instruments, fait avec Tone.js seul. Les noms sont ceux des
// groupes de MuScriptor (35 groupes, voir le carnet).
//
// Tous les instruments passent par un même bus : un peu de réverbération,
// puis un limiteur qui évite la saturation quand beaucoup de notes sonnent.

let bus = null;

// Crée le bus au premier son (après le geste de l'utilisateur).
function soundBus() {
  if (bus) return bus;
  const limiter = new Tone.Limiter(-2).toDestination();
  const reverb = new Tone.Reverb({ decay: 2.2, wet: 1 }).connect(limiter);
  const input = new Tone.Gain(0.8);
  const send = new Tone.Gain(0.18).connect(reverb); // part envoyée dans la réverbération
  input.connect(limiter);
  input.connect(send);
  bus = input;
  return bus;
}

// Famille de chaque groupe d'instruments.
const FAMILY = {
  acoustic_piano: 'piano', electric_piano: 'epiano', chromatic_percussion: 'mallet',
  organ: 'organ', orchestral_harp: 'pluck',
  acoustic_guitar: 'pluck', clean_electric_guitar: 'pluck', distorted_electric_guitar: 'lead',
  acoustic_bass: 'bass', electric_bass: 'bass', contrabass: 'bass',
  violin: 'strings', viola: 'strings', cello: 'strings', string_ensemble: 'strings', synth_strings: 'strings',
  trumpet: 'brass', trombone: 'brass', tuba: 'brass', french_horn: 'brass', brass_section: 'brass', orchestra_hit: 'brass',
  soprano_and_alto_sax: 'reed', tenor_sax: 'reed', baritone_sax: 'reed', oboe: 'reed', english_horn: 'reed',
  bassoon: 'reed', clarinet: 'reed',
  flutes: 'flute', voice: 'flute',
  synth_lead: 'lead', synth_pad: 'pad', timpani: 'timpani', drums: 'drums',
};

// Réglages Tone.js de chaque famille (instruments à hauteur). « voice » est le
// nom de la voix Tone.js, cherché au moment de jouer (Tone.js se charge après ce fichier).
const PRESETS = {
  piano: { voice: 'FMSynth', volume: -14, options: { harmonicity: 2, modulationIndex: 2.5,
    envelope: { attack: 0.002, decay: 1.2, sustain: 0.1, release: 0.8 },
    modulationEnvelope: { attack: 0.002, decay: 0.5, sustain: 0, release: 0.5 } } },
  epiano: { voice: 'FMSynth', volume: -14, options: { harmonicity: 3, modulationIndex: 1.5,
    envelope: { attack: 0.003, decay: 1.5, sustain: 0.2, release: 1 } } },
  mallet: { voice: 'FMSynth', volume: -16, options: { harmonicity: 4, modulationIndex: 3,
    envelope: { attack: 0.001, decay: 0.6, sustain: 0, release: 0.6 } } },
  organ: { voice: 'Synth', volume: -20, options: { oscillator: { type: 'sine4' },
    envelope: { attack: 0.01, decay: 0.1, sustain: 0.9, release: 0.1 } } },
  pluck: { voice: 'FMSynth', volume: -13, options: { harmonicity: 1, modulationIndex: 4,
    envelope: { attack: 0.002, decay: 0.7, sustain: 0, release: 0.3 },
    modulationEnvelope: { attack: 0.002, decay: 0.15, sustain: 0, release: 0.2 } } },
  bass: { voice: 'Synth', volume: -10, filter: 900, options: { oscillator: { type: 'triangle' },
    envelope: { attack: 0.005, decay: 0.3, sustain: 0.6, release: 0.15 } } },
  strings: { voice: 'Synth', volume: -22, filter: 2200, options: { oscillator: { type: 'fatsawtooth', count: 3, spread: 18 },
    envelope: { attack: 0.08, decay: 0.2, sustain: 0.85, release: 0.4 } } },
  brass: { voice: 'Synth', volume: -20, filter: 1600, options: { oscillator: { type: 'fatsawtooth', count: 2, spread: 10 },
    envelope: { attack: 0.04, decay: 0.2, sustain: 0.7, release: 0.2 } } },
  reed: { voice: 'Synth', volume: -19, filter: 2000, options: { oscillator: { type: 'square4' },
    envelope: { attack: 0.03, decay: 0.15, sustain: 0.8, release: 0.15 } } },
  flute: { voice: 'Synth', volume: -15, vibrato: true, options: { oscillator: { type: 'sine' },
    envelope: { attack: 0.05, decay: 0.1, sustain: 0.85, release: 0.2 } } },
  lead: { voice: 'Synth', volume: -21, filter: 2800, options: { oscillator: { type: 'square' },
    envelope: { attack: 0.005, decay: 0.1, sustain: 0.7, release: 0.1 } } },
  pad: { voice: 'Synth', volume: -24, filter: 1800, options: { oscillator: { type: 'fatsawtooth', count: 3, spread: 30 },
    envelope: { attack: 0.3, decay: 0.3, sustain: 0.8, release: 0.8 } } },
  timpani: { voice: 'MembraneSynth', volume: -10, options: { octaves: 1.5, pitchDecay: 0.08,
    envelope: { attack: 0.002, decay: 0.8, sustain: 0, release: 0.5 } } },
};

// Un instrument à une seule voix refuse deux notes au même instant : on
// décale la seconde d'une milliseconde.
function monoGuard(synth) {
  let last = -1;
  return (time, ...args) => {
    const t = Math.max(time, last + 0.001);
    last = t;
    synth.triggerAttackRelease(...args, t);
  };
}

// Batterie (notation General MIDI) : grosse caisse, caisse claire, charleston,
// toms, cymbales. Les autres frappes prennent le son de caisse claire.
function makeDrums(out) {
  const kick = new Tone.MembraneSynth({ volume: -6, pitchDecay: 0.04, octaves: 6 }).connect(out);
  const snare = new Tone.NoiseSynth({ volume: -16, noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.15, sustain: 0 } }).connect(out);
  const hat = new Tone.MetalSynth({ volume: -32, envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
    harmonicity: 5.1, modulationIndex: 32, resonance: 6000, octaves: 1 }).connect(out);
  const cymbal = new Tone.MetalSynth({ volume: -30, envelope: { attack: 0.001, decay: 0.8, release: 0.3 },
    harmonicity: 5.1, modulationIndex: 32, resonance: 4000, octaves: 1.5 }).connect(out);
  const tom = new Tone.MembraneSynth({ volume: -12, pitchDecay: 0.05, octaves: 2 }).connect(out);
  const play = {
    kick: monoGuard(kick), snare: monoGuard(snare), hat: monoGuard(hat),
    cymbal: monoGuard(cymbal), tom: monoGuard(tom),
  };
  const TOMS = { 41: 'G1', 43: 'B1', 45: 'D2', 47: 'F2', 48: 'A2', 50: 'C3' };
  return {
    play(time, note) {
      const p = note.pitch;
      if (p === 35 || p === 36) play.kick(time, 'C1', '16n');
      else if (p === 42 || p === 44 || p === 46) play.hat(time, 'C6', p === 46 ? '8n' : '32n');
      else if (p === 49 || p === 51 || p === 52 || p === 53 || p === 55 || p === 57 || p === 59) play.cymbal(time, 'C5', '4n');
      else if (TOMS[p]) play.tom(time, TOMS[p], '8n');
      else play.snare(time, '16n');
    },
    dispose() { [kick, snare, hat, cymbal, tom].forEach((s) => s.dispose()); },
  };
}

// Crée le son d'une piste. Renvoie { play(time, note), dispose() }.
function makeInstrument(instrument) {
  const out = soundBus();
  const family = FAMILY[instrument] || 'piano';
  if (family === 'drums') return makeDrums(out);

  const preset = PRESETS[family];
  const nodes = [];
  let target = out;
  if (preset.filter) {
    const filter = new Tone.Filter(preset.filter, 'lowpass').connect(target);
    nodes.push(filter);
    target = filter;
  }
  if (preset.vibrato) {
    const vibrato = new Tone.Vibrato(5, 0.08).connect(target);
    nodes.push(vibrato);
    target = vibrato;
  }
  const synth = new Tone.PolySynth(Tone[preset.voice], preset.options).connect(target);
  synth.volume.value = preset.volume;
  synth.maxPolyphony = 32;
  nodes.push(synth);

  return {
    play(time, note) {
      const freq = Tone.Frequency(note.pitch, 'midi').toFrequency();
      synth.triggerAttackRelease(freq, Math.max(note.duration, 0.06), time);
    },
    dispose() { nodes.forEach((n) => n.dispose()); },
  };
}
