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

// Le choix et le placement des oiseaux sont dans birds/branch.js, partagé avec
// la page principale.

// Noms fictifs des perchoirs (oiseaux dessinés) : seulement pour la branche de test.
const TEST_INSTRUMENTS = ['basse', 'piano', 'batterie', 'guitare', 'violon', 'flûte', 'voix'];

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
  labelsEl.innerHTML = '';

  const n = Number(countSelect.value);
  const kind = selectedKind();
  labelsEl.style.setProperty('--count', n);
  branchEl.dataset.kind = kind;
  playBtn.disabled = true;
  statusEl.textContent = 'Chargement des oiseaux…';

  // Description de chaque perchoir : nom, modèle, sens, retournement, variante.
  const specs = kind === 'lottie' ? lottieSpecs(TEST_INSTRUMENTS.slice(0, n)) : svgSpecs(n);

  let created;
  try {
    created = await createPerches(branchEl, specs, { base: '../', isCurrent: () => myBuild === buildId });
  } catch (err) {
    console.error(err);
    statusEl.textContent = 'Impossible de charger les oiseaux.';
    return;
  }
  if (myBuild !== buildId) return;

  perches = created.map((perch) => {
    const label = document.createElement('div');
    label.innerHTML = `<div class="name">${perch.name}</div><div class="state">actif</div>`;
    labelsEl.appendChild(label);
    perch.label = label;
    perch.el.addEventListener('click', () => toggleMute(perch));
    return perch;
  });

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

attachBranchArt(branchEl);
buildBranch();
