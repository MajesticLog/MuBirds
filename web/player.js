// Lecteur : un oiseau par instrument sur la branche, sa partition dessous,
// les notes rejouées avec des sons provisoires (sounds.js) en attendant le
// sifflement. Les oiseaux dansent sur les temps trouvés par MuScriptor.
// Clic sur un oiseau (ou sa partition) : il se tait, ou rejoue.
//
// Il reçoit les résultats par l'évènement « mubirds:transcription » (voir
// app.js) et garde le dernier résultat de chaque taille de modèle, pour
// pouvoir comparer small et medium sur le même morceau.

const MAX_BIRDS = 7; // au-delà : les instruments qui ont le plus de notes

const stageEmpty = document.getElementById('stage-empty');
const branchEl = document.getElementById('branch');
const scoresEl = document.getElementById('scores');
const infoEl = document.getElementById('player-info');
const resultsEl = document.getElementById('results');
const listenBtn = document.getElementById('listen');
const withOriginal = document.getElementById('with-original');
const originalEl = document.getElementById('original');

const results = {}; // { 'muscriptor-small': résultat, 'muscriptor-medium': résultat }
let currentFile = null; // le morceau envoyé (reste dans le navigateur)
let current = null; // résultat affiché
let birds = []; // un par piste affichée : { track, perch, score, canvas, muted, sound, part }
let playing = false;
let scheduled = []; // évènements programmés sur l'horloge Tone (temps, fin)
let buildId = 0; // pour ignorer une branche devenue obsolète
let frame = null;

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
  const hidden = Math.max(0, r.tracks.length - MAX_BIRDS);
  const more = hidden ? ` · + ${hidden} instrument${hidden > 1 ? 's' : ''} non affiché${hidden > 1 ? 's' : ''}` : '';
  infoEl.textContent = `${r.model} · ${r.duration} s · ${tempo} · ${r.tracks.length} instrument(s), ${total} notes${timing}${more}`;
  buildBirds();
}

function selectedKind() {
  return document.querySelector('input[name="kind"]:checked').value;
}

// Les pistes qui deviennent des oiseaux : au plus 7, celles qui ont le plus
// de notes, dans l'ordre du résultat.
function shownTracks(r) {
  const kept = [...r.tracks].sort((a, b) => b.notes.length - a.notes.length).slice(0, MAX_BIRDS);
  return r.tracks.filter((t) => kept.includes(t));
}

async function buildBirds() {
  const myBuild = ++buildId;
  clearBirds();
  const tracks = shownTracks(current);
  listenBtn.disabled = true;
  stageEmpty.hidden = true;
  branchEl.hidden = false;
  scoresEl.hidden = false;
  if (!tracks.length) {
    infoEl.textContent += ' · aucune note trouvée';
    return;
  }

  const kind = selectedKind();
  if (kind === 'lottie') await waitFor(() => window.lottie); // lottie-web se charge sans bloquer la page
  const names = tracks.map((t) => t.instrument);
  // Les oiseaux viennent au hasard, quel que soit l'instrument.
  const specs = kind === 'lottie' ? lottieSpecs(names) : svgSpecs(names.length, { names, random: true });
  scoresEl.style.setProperty('--count', tracks.length);

  let perches;
  try {
    perches = await createPerches(branchEl, specs, { isCurrent: () => myBuild === buildId });
  } catch (err) {
    console.error(err);
    infoEl.textContent = 'Impossible de charger les oiseaux.';
    return;
  }
  if (myBuild !== buildId) return;

  scoresEl.innerHTML = '';
  birds = tracks.map((track, i) => {
    const perch = perches[i];
    const canvas = document.createElement('canvas');
    canvas.title = track.instrument;
    scoresEl.appendChild(canvas);
    const bird = { track, perch, canvas, score: createScore(canvas, track, perch.spec.color), muted: false };
    const toggle = () => toggleMute(bird);
    perch.el.addEventListener('click', toggle);
    canvas.addEventListener('click', toggle);
    return bird;
  });
  drawScores(0);
  listenBtn.disabled = false;
}

function clearBirds() {
  for (const b of birds) if (b.perch.bird) b.perch.bird.destroy();
  birds = [];
  branchEl.innerHTML = '';
  scoresEl.innerHTML = '';
}

// Attend qu'une condition soit vraie (une bibliothèque chargée, par exemple).
function waitFor(check) {
  return new Promise((resolve) => {
    const tick = () => (check() ? resolve() : setTimeout(tick, 50));
    tick();
  });
}

function toggleMute(bird) {
  bird.muted = !bird.muted;
  bird.perch.el.classList.toggle('muted', bird.muted);
  bird.canvas.classList.toggle('muted', bird.muted);
  if (bird.part) bird.part.mute = bird.muted;
  // Il finit le temps en cours puis revient au repos ; réactivé, il reprend au temps suivant.
  if (bird.muted && bird.perch.bird) bird.perch.bird.idle();
  if (!playing) drawScores(0);
}

// --- Partitions --------------------------------------------------------------

function drawScores(t) {
  for (const b of birds) b.score.draw(t, b.muted);
}

function animate() {
  drawScores(Tone.getTransport().seconds);
  frame = requestAnimationFrame(animate);
}

// --- Lecture -----------------------------------------------------------------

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

  // Les notes de chaque oiseau.
  for (const bird of birds) {
    bird.sound = makeInstrument(bird.track.instrument);
    bird.part = new Tone.Part((time, note) => bird.sound.play(time, note),
      bird.track.notes.map((n) => [n.start, n]));
    bird.part.mute = bird.muted;
    bird.part.start(0);
  }

  // La danse : à chaque temps trouvé par MuScriptor, les oiseaux actifs
  // dansent un temps, à la vitesse du temps en cours (écart avec le suivant).
  const beats = current.beats || [];
  beats.forEach((at, i) => {
    const next = beats[i + 1] ?? (i > 0 ? at + (at - beats[i - 1]) : at + 0.5);
    const bpm = 60 / Math.max(0.2, next - at);
    scheduled.push(transport.schedule((time) => {
      Tone.getDraw().schedule(() => onBeat(bpm), time);
    }, at));
  });
  scheduled.push(transport.scheduleOnce((time) => Tone.getDraw().schedule(stop, time), current.duration + 0.5));

  transport.start();
  if (withOriginal.checked && currentFile) {
    originalEl.currentTime = 0;
    originalEl.play();
  }
  playing = true;
  listenBtn.textContent = 'Arrêter';
  animate();
}

function onBeat(bpm) {
  if (!playing) return;
  window.mubirdsPlayer.beatCount += 1;
  for (const b of birds) if (!b.muted && b.perch.bird) b.perch.bird.beat(bpm);
}

function stop() {
  const transport = Tone.getTransport();
  transport.stop();
  for (const id of scheduled) transport.clear(id);
  scheduled = [];
  originalEl.pause();
  for (const b of birds) {
    if (b.part) b.part.dispose();
    if (b.sound) b.sound.dispose();
    b.part = null;
    b.sound = null;
    if (b.perch.bird) b.perch.bird.idle();
  }
  cancelAnimationFrame(frame);
  playing = false;
  listenBtn.textContent = 'Écouter';
  drawScores(0);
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
// Changer de sorte d'oiseaux : on reconstruit la branche.
document.getElementById('kind').addEventListener('change', () => {
  if (!current) return;
  if (playing) stop();
  buildBirds();
});
// La largeur des partitions suit celle de la fenêtre.
window.addEventListener('resize', () => { if (!playing) drawScores(0); });

// Accès pour les tests automatiques (Playwright).
window.mubirdsPlayer = {
  get birds() { return birds; },
  get current() { return current; },
  isPlaying: () => playing,
  beatCount: 0,
};
