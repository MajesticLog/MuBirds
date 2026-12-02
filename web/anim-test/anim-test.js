// Branche de test : 1 à 7 oiseaux, dessinés (Lottie) ou SVG, calés sur un
// métronome Tone.js. Clic sur un oiseau : il se tait ou reprend.
//
// Chaque oiseau, quelle que soit sa sorte, répond aux mêmes ordres :
// beat(bpm), idle(), destroy() (voir birds/lottie-bird.js et birds/svg-bird.js).
// Cette page ne sait donc pas quelle sorte d'oiseau elle pilote.

const statusEl = document.getElementById('status');
const playBtn = document.getElementById('play');
const branchEl = document.getElementById('branch');
const labelsEl = document.getElementById('labels');
const countSelect = document.getElementById('count');

// --- Oiseaux dessinés : modèles, variantes de couleur et de taille --------

// Deux modèles. Teinte moyenne du corps, mesurée sur les PNG des exports :
// sert à viser une teinte précise quelle que soit la base (voir lottieVariants).
// « facing » : le sens dans lequel le dessin regarde sans retournement.
const LOTTIE_MODELS = {
  green: { url: '../birds/greenBird.json', baseHue: 141, facing: 'right' },
  red: { url: '../birds/redBird.json', baseHue: 33, facing: 'left' },
};
// Hauteur des pieds dans l'image Lottie (en % depuis le haut), pour poser
// les oiseaux sur la branche et ancrer le changement de taille.
const LOTTIE_FEET = { green: '93%', red: '97%' };
// Même chose pour les oiseaux SVG (pattes vers y = 190 sur 220).
const SVG_FEET = '86%';

// Noms fictifs des perchoirs : seulement pour la branche de test.
const TEST_INSTRUMENTS = ['basse', 'piano', 'batterie', 'guitare', 'violon', 'flûte', 'voix'];

// Teintes cibles bien espacées, à plus de 25° du vert (141) et du
// rouge-orangé (33) des deux modèles d'origine.
const VARIANT_HUES = [195, 235, 275, 315, 60, 355];

// Mélange une liste au hasard (mélange de Fisher-Yates).
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Tire au hasard n valeurs parmi deux, à peu près autant de chaque
// (dès 2 oiseaux, les deux sont présentes), dans un ordre mélangé.
function mixOfTwo(n, a, b) {
  const first = Math.random() < 0.5 ? a : b;
  const second = first === a ? b : a;
  return shuffle(Array.from({ length: n }, (_, i) => (i % 2 === 0 ? first : second)));
}

// Oiseaux dessinés : pour chaque perchoir, un modèle (vert ou rouge) et un
// sens (gauche ou droite), tirés au hasard à chaque chargement. Si le sens
// voulu n'est pas celui du dessin, l'oiseau est retourné (miroir CSS).
function lottieSpecs(n) {
  const models = mixOfTwo(n, 'green', 'red');
  const facings = mixOfTwo(n, 'left', 'right');
  const variants = lottieVariants(models);
  return models.map((model, i) => ({
    name: TEST_INSTRUMENTS[i],
    model,
    facing: facings[i],
    flipped: facings[i] !== LOTTIE_MODELS[model].facing,
    variant: variants[i],
  }));
}

// Variante d'un oiseau dessiné. Le premier oiseau de chaque modèle (le premier
// vert, le premier rouge) garde ses couleurs d'origine et sa taille. Les
// suivants : une teinte de VARIANT_HUES (jamais deux fois la même) et une
// taille entre 0,8 et 1,2, tirées au hasard.
function lottieVariants(models) {
  const hues = shuffle(VARIANT_HUES);
  const modelUsed = new Set();
  return models.map((model) => {
    if (!modelUsed.has(model)) {
      modelUsed.add(model);
      return { hueRotate: 0, scale: 1 };
    }
    const targetHue = hues.pop();
    const baseHue = LOTTIE_MODELS[model].baseHue;
    const hueRotate = Math.round((((targetHue - baseHue) % 360) + 360) % 360);
    const scale = Math.round((0.8 + Math.random() * 0.4) * 100) / 100; // 0,80 à 1,20
    return { hueRotate, scale };
  });
}

// --- Oiseaux SVG : chacun regarde le centre de la branche ----------------

// À gauche du centre, l'oiseau doit regarder à droite ; à droite du centre,
// à gauche ; au centre (nombre impair), peu importe.
function slotFacings(n) {
  const mid = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => (i < mid ? 'right' : i > mid ? 'left' : 'any'));
}

// Oiseaux SVG : ordre d'apparition quand on en affiche moins de 7
// (alterne les deux sens, pour retourner le moins d'oiseaux possible).
const SVG_ORDER = ['Lavande', 'Vermillon', 'Rouge-gorge', 'Ocre', 'Rayé', 'Huppe rose', 'Olive'];

// Place les oiseaux SVG choisis sur les emplacements. D'abord ceux dont le
// sens naturel convient, puis les autres : au centre sans retournement,
// ailleurs retournés.
function placeSvgBirds(n) {
  const chosen = SVG_ORDER.slice(0, n).map((name) => SVG_BIRDS.find((b) => b.name === name));
  const slots = slotFacings(n);
  const placed = new Array(n).fill(null);
  const remaining = [...chosen];

  slots.forEach((slotFacing, i) => {
    if (slotFacing === 'any') return;
    const k = remaining.findIndex((def) => svgBirdFacing(def) === slotFacing);
    if (k >= 0) placed[i] = { def: remaining.splice(k, 1)[0], flipped: false };
  });
  slots.forEach((slotFacing, i) => {
    if (placed[i]) return;
    placed[i] = { def: remaining.shift(), flipped: slotFacing !== 'any' };
  });
  return placed;
}

// --- Construction de la branche ------------------------------------------

let perches = []; // { el, label, bird, muted, name, spec }
let buildId = 0; // pour ignorer un chargement devenu obsolète

function selectedKind() {
  return document.querySelector('input[name="kind"]:checked').value;
}

async function buildBranch() {
  const myBuild = ++buildId;
  perches.forEach((p) => p.bird && p.bird.destroy());
  perches = [];
  branchEl.innerHTML = '';
  labelsEl.innerHTML = '';

  const n = Number(countSelect.value);
  const kind = selectedKind();
  branchEl.style.setProperty('--count', n);
  labelsEl.style.setProperty('--count', n);
  branchEl.dataset.kind = kind;
  playBtn.disabled = true;
  statusEl.textContent = 'Chargement des oiseaux…';

  // Description de chaque perchoir : nom, modèle, sens, retournement, variante.
  let specs;
  if (kind === 'lottie') {
    specs = lottieSpecs(n);
  } else {
    specs = placeSvgBirds(n).map(({ def, flipped }, i) => ({
      name: def.name, def, flipped, facing: svgBirdFacing(def), idleDelay: -i * 0.45,
    }));
  }

  perches = specs.map((spec) => {
    const el = document.createElement('div');
    el.className = 'perch';
    el.dataset.name = spec.name;
    el.innerHTML = `
      <div class="stage">
        <div class="variant"><div class="flip${spec.flipped ? ' flipped' : ''}"></div></div>
        <span class="zzz">z</span>
      </div>`;
    const variantEl = el.querySelector('.variant');
    if (kind === 'lottie') {
      variantEl.style.setProperty('--feet', LOTTIE_FEET[spec.model]);
      variantEl.style.setProperty('--scale', spec.variant.scale);
      if (spec.variant.hueRotate) variantEl.style.filter = `hue-rotate(${spec.variant.hueRotate}deg)`;
    } else {
      variantEl.style.setProperty('--feet', SVG_FEET);
    }
    branchEl.appendChild(el);

    const label = document.createElement('div');
    label.innerHTML = `<div class="name">${spec.name}</div><div class="state">actif</div>`;
    labelsEl.appendChild(label);

    const perch = { el, label, bird: null, muted: false, name: spec.name, spec };
    el.addEventListener('click', () => toggleMute(perch));
    return perch;
  });

  // Création des oiseaux (les Lottie se chargent en parallèle).
  try {
    await Promise.all(perches.map(async (perch) => {
      const holder = perch.el.querySelector('.flip');
      const bird = kind === 'lottie'
        ? await createLottieBird(holder, LOTTIE_MODELS[perch.spec.model].url)
        : createSvgBird(holder, perch.spec.def, { idleDelay: perch.spec.idleDelay });
      if (myBuild !== buildId) { bird.destroy(); return; } // branche reconstruite entre-temps
      perch.bird = bird;
    }));
  } catch (err) {
    console.error(err);
    statusEl.textContent = 'Impossible de charger les oiseaux.';
    return;
  }
  if (myBuild !== buildId) return;

  playBtn.disabled = false;
  updateStatus();
}

function toggleMute(perch) {
  perch.muted = !perch.muted;
  perch.el.classList.toggle('muted', perch.muted);
  perch.label.querySelector('.state').textContent = perch.muted ? 'silencieux' : 'actif';
  // Il finit le temps en cours puis revient au repos ; s'il est réactivé,
  // il reprend au temps suivant (voir onBeat).
  if (perch.muted && perch.bird) perch.bird.idle();
}

// --- Le métronome (Tone.js) -----------------------------------------------

// Les objets audio sont créés au premier clic sur « Jouer », pas au chargement :
// le navigateur n'autorise le son qu'après un geste, et une page sans audio
// (certains navigateurs de test) doit quand même afficher les oiseaux.
let transport = null;
let click = null;
let playing = false;
let repeatId = null;

function setupAudio() {
  transport = Tone.getTransport();
  // Un clic court et sec : une onde carrée très brève.
  click = new Tone.Synth({
    oscillator: { type: 'square' },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.01 },
    volume: -14,
  }).toDestination();
}

function selectedBpm() {
  return Number(document.querySelector('input[name="bpm"]:checked').value);
}

function updateStatus() {
  const what = selectedKind() === 'lottie' ? 'Oiseaux dessinés' : 'Oiseaux SVG';
  statusEl.textContent = playing ? `${what} : danse à ${selectedBpm()} BPM` : `${what} : au repos`;
}

async function start() {
  if (!window.AudioContext && !window.webkitAudioContext) {
    statusEl.textContent = "Le son n'est pas disponible dans ce navigateur.";
    return;
  }
  // Tone.start() est appelé dans le clic : sur iPhone, le son n'est autorisé qu'après un geste.
  await Tone.start();
  if (!click) setupAudio();
  transport.bpm.value = selectedBpm();

  // À chaque noire (« 4n » = un temps) :
  // - le clic est programmé à l'heure exacte « time » de l'horloge audio ;
  // - Tone.getDraw() appelle onBeat au moment où ce son sort,
  //   pour que l'image tombe sur le clic et non un peu avant.
  repeatId = transport.scheduleRepeat((time) => {
    click.triggerAttackRelease('C6', '32n', time);
    Tone.getDraw().schedule(onBeat, time);
  }, '4n', 0);

  transport.start();
  playing = true;
  playBtn.textContent = 'Arrêter';
  updateStatus();
}

function onBeat() {
  if (!playing) return;
  const bpm = transport.bpm.value;
  // Mesure pour les tests : où en est le premier oiseau dessiné actif.
  const first = perches.find((p) => !p.muted && p.bird && p.bird.kind === 'lottie');
  window.birdTest.beats.push({ at: performance.now(), frameBefore: first ? first.bird.absoluteFrame() : null });
  for (const perch of perches) {
    if (!perch.muted && perch.bird) perch.bird.beat(bpm);
  }
}

function stop() {
  transport.stop();
  transport.clear(repeatId);
  repeatId = null;
  playing = false;
  playBtn.textContent = 'Jouer';
  perches.forEach((p) => p.bird && p.bird.idle());
  updateStatus();
}

playBtn.addEventListener('click', () => (playing ? stop() : start()));

// Changer le tempo pendant la lecture : pris en compte au temps suivant.
document.getElementById('tempo').addEventListener('change', () => {
  if (transport) transport.bpm.value = selectedBpm();
  updateStatus();
});

// Changer de sorte d'oiseaux ou de nombre : on reconstruit la branche.
// Si le métronome tourne, les nouveaux oiseaux dansent dès le temps suivant.
document.getElementById('kind').addEventListener('change', buildBranch);
countSelect.addEventListener('change', buildBranch);

// Accès pour les tests automatiques (Playwright).
window.birdTest = {
  get perches() { return perches; },
  beats: [],
  isPlaying: () => playing,
};

buildBranch();
