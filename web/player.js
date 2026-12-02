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
// Les pistes affichées, et pour chacune : muette ou non, son (pendant la
// lecture) et oiseau. Le son ne dépend pas de l'oiseau : changer de sorte
// d'oiseaux pendant la lecture ne coupe pas la musique.
let tracks = []; // { track, muted, sound, part }
let birds = []; // dessin de chaque piste, même ordre : { perch, canvas, score }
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
  tracks = shownTracks(current).map((track) => ({ track, muted: false, sound: null, part: null }));
  const r = current;
  const total = r.tracks.reduce((sum, t) => sum + t.notes.length, 0);
  const tempo = r.bpm ? `${Math.round(r.bpm)} BPM${r.steady === false ? ' (irrégulier)' : ''}` : 'tempo non trouvé';
  const timing = r.timing ? ` · analyse ${Math.round(r.timing.beats_seconds + r.timing.notes_seconds)} s` : '';
  const hidden = Math.max(0, r.tracks.length - MAX_BIRDS);
  const more = hidden ? ` · + ${hidden} instrument${hidden > 1 ? 's' : ''} non affiché${hidden > 1 ? 's' : ''}` : '';
  const title = r.title ? `${r.title} · ` : '';
  infoEl.textContent = `${title}${r.model} · ${r.duration} s · ${tempo} · ${r.tracks.length} instrument(s), ${total} notes${timing}${more}`;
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

// Crée les oiseaux et leurs partitions pour les pistes affichées. Ne touche
// pas au son : peut être appelé pendant la lecture.
async function buildBirds() {
  const myBuild = ++buildId;
  clearBirds();
  if (!playing) listenBtn.disabled = true;
  stageEmpty.hidden = true;
  branchEl.hidden = false;
  scoresEl.hidden = false;
  if (!tracks.length) {
    infoEl.textContent += ' · aucune note trouvée';
    return;
  }

  const kind = selectedKind();
  if (kind === 'lottie') await waitFor(() => window.lottie); // lottie-web se charge sans bloquer la page
  const names = tracks.map((t) => t.track.instrument);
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
  birds = tracks.map((t, i) => {
    const perch = perches[i];
    const canvas = document.createElement('canvas');
    canvas.title = t.track.instrument;
    scoresEl.appendChild(canvas);
    const bird = { perch, canvas, score: createScore(canvas, t.track, perch.spec.color) };
    const toggle = () => toggleMute(i);
    perch.el.addEventListener('click', toggle);
    canvas.addEventListener('click', toggle);
    return bird;
  });
  showMuted();
  if (!playing) drawScores(0);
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

function toggleMute(i) {
  const t = tracks[i];
  t.muted = !t.muted;
  if (t.part) t.part.mute = t.muted;
  showMuted();
  // Il finit le temps en cours puis revient au repos ; réactivé, il reprend au temps suivant.
  const bird = birds[i];
  if (t.muted && bird && bird.perch.bird) bird.perch.bird.idle();
  if (!playing) drawScores(0);
}

// Oiseaux et partitions des pistes muettes : pâles.
function showMuted() {
  birds.forEach((b, i) => {
    b.perch.el.classList.toggle('muted', tracks[i].muted);
    b.canvas.classList.toggle('muted', tracks[i].muted);
  });
}

// --- Partitions --------------------------------------------------------------

function drawScores(t) {
  birds.forEach((b, i) => b.score.draw(t, tracks[i].muted));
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

  // Les notes de chaque piste.
  for (const t of tracks) {
    const sound = makeInstrument(t.track.instrument);
    t.sound = sound;
    t.part = new Tone.Part((time, note) => sound.play(time, note), t.track.notes.map((n) => [n.start, n]));
    t.part.mute = t.muted;
    t.part.start(0);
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
  birds.forEach((b, i) => { if (!tracks[i].muted && b.perch.bird) b.perch.bird.beat(bpm); });
}

function stop() {
  const transport = Tone.getTransport();
  transport.stop();
  for (const id of scheduled) transport.clear(id);
  scheduled = [];
  originalEl.pause();
  for (const t of tracks) {
    if (t.part) t.part.dispose();
    if (t.sound) t.sound.dispose();
    t.part = null;
    t.sound = null;
  }
  for (const b of birds) if (b.perch.bird) b.perch.bird.idle();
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
// Changer de sorte d'oiseaux : on reconstruit la branche, sans arrêter la
// musique ; les nouveaux oiseaux dansent dès le temps suivant.
document.getElementById('kind').addEventListener('change', () => {
  if (current) buildBirds();
});
// La largeur des partitions suit celle de la fenêtre.
window.addEventListener('resize', () => { if (!playing) drawScores(0); });

// Le dessin de la branche, refait à chaque changement de largeur.
attachBranchArt(branchEl);

// Accès pour les tests automatiques (Playwright).
window.mubirdsPlayer = {
  get tracks() { return tracks; },
  get birds() { return birds; },
  get current() { return current; },
  isPlaying: () => playing,
  beatCount: 0,
};
