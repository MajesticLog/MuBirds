// Test d'animation : l'oiseau se cale sur un métronome.
// Le code ne crée aucun mouvement : il choisit le segment de l'animation
// Glaxnimate, le moment où le lancer et sa vitesse.

// Segments de l'export Glaxnimate (30 images par seconde).
// Attention : lottie-web n'affiche pas la dernière image d'un segment.
// [a, b] joue les images a à b - 1.
const SEGMENTS = {
  // Repos : images 0 à 59 puis retour à 0 (l'image 60 a la même pose que 0).
  idle: [0, 60],
  // Un temps : images 61 à 90 incluse. L'image 90 a la même pose que 61,
  // donc l'oiseau finit son temps exactement dans la pose de départ.
  beat: [61, 91],
};
const FPS = 30;
// Le cycle beat va de la pose 61 à la même pose en 90 : 29 intervalles d'image.
const BEAT_CYCLE_FRAMES = 90 - 61;

const statusEl = document.getElementById('status');
const playBtn = document.getElementById('play');

// --- L'oiseau -------------------------------------------------------------

// loadBird (birds/fix-export.js) lit le JSON, corrige l'opacité des yeux en
// mémoire, puis lottie-web dessine l'oiseau en SVG dans #bird.
// L'animation ne démarre pas seule : c'est nous qui choisissons le segment.
let bird = null;

loadBird(document.getElementById('bird'), '../birds/greenBird.json')
  .then((anim) => {
    bird = anim;
    playIdle();
    playBtn.disabled = false;
  })
  .catch((err) => {
    console.error(err);
    statusEl.textContent = "Impossible de charger l'oiseau.";
  });

// Repos : vitesse normale, le segment idle reboucle tout seul.
function playIdle() {
  bird.loop = true;
  bird.setSpeed(1);
  bird.playSegments(SEGMENTS.idle, true);
  statusEl.textContent = 'Au repos (idle)';
}

// Un temps : on relance le segment beat depuis l'image 61.
// loop: false, pour que l'oiseau s'arrête sur l'image 90 (même pose que 61)
// si le temps suivant arrive un peu tard, au lieu de recommencer seul.
function playOneBeat(bpm) {
  bird.loop = false;
  bird.setSpeed(beatSpeed(bpm));
  bird.playSegments(SEGMENTS.beat, true);
}

// Vitesse pour que le cycle 61 → 90 dure exactement un temps.
// À vitesse 1, il dure 29 / 30 s. Un temps dure 60 / bpm s.
// Vitesse = durée à vitesse 1 / durée voulue = (29 / 30) × (bpm / 60).
// À 120 BPM : 1,93 (proche de 2) ; à 90 BPM : 1,45.
function beatSpeed(bpm) {
  return (BEAT_CYCLE_FRAMES / FPS) * (bpm / 60);
}

// Image absolue affichée (currentFrame est compté depuis le début du segment).
function absoluteFrame() {
  return bird.firstFrame + bird.currentFrame;
}

// --- Le métronome (Tone.js) -----------------------------------------------

// Les objets audio sont créés au premier clic sur « Jouer », pas au chargement :
// le navigateur n'autorise le son qu'après un geste, et une page sans audio
// (certains navigateurs de test) doit quand même afficher l'oiseau.
let transport = null;
let click = null;

function setupAudio() {
  transport = Tone.getTransport();
  // Un clic court et sec : une onde carrée très brève.
  click = new Tone.Synth({
    oscillator: { type: 'square' },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.01 },
    volume: -14,
  }).toDestination();
}

let state = 'idle'; // 'idle' | 'beat' | 'stopping'
let repeatId = null;

function selectedBpm() {
  return Number(document.querySelector('input[name="bpm"]:checked').value);
}

async function start() {
  if (!window.AudioContext && !window.webkitAudioContext) {
    statusEl.textContent = "Le son n'est pas disponible dans ce navigateur.";
    return;
  }
  // Le navigateur (surtout sur iPhone) n'autorise le son qu'après un geste :
  // Tone.start() est appelé dans le clic sur « Jouer ».
  await Tone.start();
  if (!click) setupAudio();
  transport.bpm.value = selectedBpm();

  // À chaque noire (« 4n » = un temps) :
  // - le clic est programmé à l'heure exacte « time » de l'horloge audio ;
  // - Tone.getDraw() appelle notre fonction au moment où ce son sort,
  //   pour que l'image tombe sur le clic et non un peu avant.
  repeatId = transport.scheduleRepeat((time) => {
    click.triggerAttackRelease('C6', '32n', time);
    Tone.getDraw().schedule(onBeat, time);
  }, '4n', 0);

  transport.start();
  state = 'beat';
  playBtn.textContent = 'Arrêter';
  statusEl.textContent = `Danse à ${selectedBpm()} BPM (beat)`;
}

function onBeat() {
  if (state !== 'beat') return;
  window.birdTest.beats.push({ frameBefore: absoluteFrame(), at: performance.now() });
  playOneBeat(transport.bpm.value);
}

function stop() {
  transport.stop();
  transport.clear(repeatId);
  repeatId = null;
  playBtn.textContent = 'Jouer';

  // Retour au repos sans saut : on laisse finir le cycle en cours
  // (il revient à la pose de départ), puis on lance idle.
  if (bird.isPaused) {
    state = 'idle';
    playIdle();
    return;
  }
  state = 'stopping';
  statusEl.textContent = 'Fin du temps en cours…';
  const removeListener = bird.addEventListener('complete', () => {
    removeListener();
    if (state !== 'stopping') return; // relancé entre-temps
    state = 'idle';
    playIdle();
  });
}

playBtn.addEventListener('click', () => {
  if (state === 'beat') stop();
  else start();
});

// Changer le tempo pendant la lecture : pris en compte au temps suivant.
document.getElementById('tempo').addEventListener('change', () => {
  if (!transport) return;
  transport.bpm.value = selectedBpm();
  if (state === 'beat') statusEl.textContent = `Danse à ${selectedBpm()} BPM (beat)`;
});

// Accès pour les tests automatiques (Playwright).
window.birdTest = { get bird() { return bird; }, SEGMENTS, beatSpeed, beats: [], absoluteFrame, getState: () => state };
