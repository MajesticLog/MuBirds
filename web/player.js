// Lecteur : un oiseau par instrument, sa partition dessous, les notes rejouées
// avec des sons provisoires (sounds.js) en attendant le sifflement.
// Les oiseaux dansent sur les temps trouvés par MuScriptor, seulement quand
// leur partition a des notes : un oiseau qui ne joue pas revient au repos,
// puis reprend la danse quand sa partition reprend.
// Clic sur un oiseau (ou sa partition) : il se tait, ou rejoue.
//
// Il reçoit les résultats par l'évènement « mubirds:transcription » (voir
// app.js et examples.js) et garde le résultat de chaque taille de modèle pour
// le même morceau : le bouton robot passe de l'un à l'autre.

const MAX_BIRDS = 7; // au-delà : les instruments qui ont le plus de notes

const perchesEl = document.getElementById('perches');
const scoresEl = document.getElementById('scores');
const infoEl = document.getElementById('player-info');
const listenBtn = document.getElementById('listen');

const results = {}; // { small: résultat, medium: résultat }
let currentFile = null; // le morceau dont viennent les résultats
let current = null; // résultat affiché
// Les pistes affichées, et pour chacune : muette ou non, son (pendant la
// lecture). Le son ne dépend pas de l'oiseau : changer de style d'oiseaux
// pendant la lecture ne coupe pas la musique.
let tracks = []; // { track, muted, sound, part, spans }
let birds = []; // dessin de chaque piste, même ordre : { perch, canvas, score }
let playing = false;
let scheduled = []; // évènements programmés sur l'horloge Tone (temps, fin)
let buildId = 0; // pour ignorer des oiseaux devenus obsolètes
let frame = null;

function sizeOf(result) { return result.model.replace('muscriptor-', ''); }

// --- Réception des résultats -------------------------------------------------

window.addEventListener('mubirds:transcription', (event) => {
  const { result, file } = event.detail;
  // Nouveau morceau : on oublie les résultats de l'ancien.
  if (file && file !== currentFile) {
    for (const key of Object.keys(results)) delete results[key];
    currentFile = file;
  }
  results[sizeOf(result)] = result;
  // On montre le résultat de la taille choisie avec le robot s'il existe.
  show(results[selectedSize()] ? selectedSize() : sizeOf(result));
});

// Le robot change de taille : si ce morceau a un résultat pour elle, on y passe.
window.addEventListener('mubirds:size', (event) => {
  if (results[event.detail] && current !== results[event.detail]) {
    show(event.detail);
    showStatus(t('result.switched', { size: event.detail }));
  }
});

// --- Affichage d'un résultat -------------------------------------------------

function show(size) {
  if (playing) stop();
  current = results[size];
  tracks = shownTracks(current).map((track) => ({ track, muted: false, sound: null, part: null, spans: noteSpans(track) }));
  showInfo();
  setScene('birds');
  buildBirds();
}

// Ligne sous les partitions : titre, taille du modèle, tempo, instruments.
function showInfo() {
  if (!current) return;
  const r = current;
  const tempo = r.bpm ? t('info.tempo', { bpm: Math.round(r.bpm) }) : t('info.noTempo');
  const hidden = Math.max(0, r.tracks.length - MAX_BIRDS);
  const more = hidden ? t(hidden > 1 ? 'info.hiddenPlural' : 'info.hidden', { n: hidden }) : '';
  const n = r.tracks.length;
  const title = r.title ? `${r.title} · ` : '';
  const noNotes = tracks.length ? '' : t('info.noNotes');
  infoEl.textContent = `${title}${sizeOf(r)} · ${tempo} · ${t(n > 1 ? 'info.instrumentsPlural' : 'info.instruments', { n })}${more}${noNotes}`;
}

function selectedKind() {
  return document.getElementById('kind-btn').dataset.kind;
}

// Les pistes qui deviennent des oiseaux : au plus 7, celles qui ont le plus
// de notes, dans l'ordre du résultat.
function shownTracks(r) {
  const kept = [...r.tracks].sort((a, b) => b.notes.length - a.notes.length).slice(0, MAX_BIRDS);
  return r.tracks.filter((t) => kept.includes(t));
}

// Moments où une piste joue : [début, fin] de chaque note, triés par début.
// Une frappe de batterie (sans durée) compte pour 0,15 s.
function noteSpans(track) {
  return track.notes.map((n) => [n.start, n.start + Math.max(n.duration, 0.15)]).sort((a, b) => a[0] - b[0]);
}

// La piste joue-t-elle entre from et to ? (recherche dans les notes triées)
function playsBetween(spans, from, to) {
  let lo = 0;
  let hi = spans.length;
  while (lo < hi) { // première note qui commence après « to »
    const mid = (lo + hi) >> 1;
    if (spans[mid][0] < to) lo = mid + 1; else hi = mid;
  }
  // Les notes longues : on regarde quelques notes avant.
  for (let i = lo - 1; i >= 0 && i >= lo - 40; i--) if (spans[i][1] > from) return true;
  return false;
}

// Crée les oiseaux et leurs partitions pour les pistes affichées. Ne touche
// pas au son : peut être appelé pendant la lecture.
async function buildBirds() {
  const myBuild = ++buildId;
  clearBirds();
  if (!playing) listenBtn.disabled = true;
  if (!tracks.length) return; // la ligne d'info le dit déjà

  const kind = selectedKind();
  if (kind === 'lottie') await waitFor(() => window.lottie); // lottie-web se charge sans bloquer la page
  if (myBuild !== buildId) return;
  const names = tracks.map((t) => t.track.instrument);
  // Les oiseaux viennent au hasard, quel que soit l'instrument.
  const specs = kind === 'lottie' ? lottieSpecs(names) : svgSpecs(names.length, { names, random: true });
  scoresEl.style.setProperty('--count', tracks.length);

  let perches;
  try {
    perches = await createPerches(perchesEl, specs, { isCurrent: () => myBuild === buildId });
  } catch (err) {
    console.error(err);
    showStatus(t('birds.error'), { error: true });
    return;
  }
  if (myBuild !== buildId) return;

  scoresEl.innerHTML = '';
  birds = tracks.map((t, i) => {
    const perch = perches[i];
    const canvas = document.createElement('canvas');
    canvas.title = t.track.instrument;
    canvas.style.setProperty('--bird-color', perch.spec.color);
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
  perchesEl.innerHTML = '';
  scoresEl.innerHTML = '';
}

// Attend qu'une condition soit vraie (une bibliothèque chargée, par exemple).
function waitFor(check) {
  return new Promise((resolve) => {
    const tick = () => (check() ? resolve() : setTimeout(tick, 50));
    tick();
  });
}

// --- Bulle d'aide ------------------------------------------------------------
// « Clique sur un oiseau pour le faire taire » : une seule fois, 2 s après le
// début de la première écoute ; disparaît au premier clic sur un oiseau ou
// après 7 s, et ne revient pas (retenu dans le navigateur).

const hintEl = document.getElementById('bird-hint');
let hintTimers = [];
function hintSeen() {
  try { return localStorage.getItem('mubirds-hint') === 'vu'; } catch { return false; }
}
function markHintSeen() {
  try { localStorage.setItem('mubirds-hint', 'vu'); } catch { /* rien */ }
}
function hintText() {
  return t(window.matchMedia('(hover: none)').matches ? 'hint.tap' : 'hint.click');
}
function scheduleHint() {
  if (hintSeen()) return;
  hintTimers.push(setTimeout(() => {
    if (!playing || hintSeen()) return;
    markHintSeen();
    hintEl.textContent = hintText();
    hintEl.hidden = false;
    hintTimers.push(setTimeout(hideHint, 7000));
  }, 2000));
}
function hideHint() {
  hintTimers.forEach(clearTimeout);
  hintTimers = [];
  hintEl.hidden = true;
}

function toggleMute(i) {
  // On a compris comment ça marche : la bulle d'aide n'a plus lieu d'être.
  markHintSeen();
  hideHint();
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
    showStatus(t('sound.none'), { error: true });
    return;
  }
  if (!window.Tone) {
    showStatus(t('sound.loading'));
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

  // La danse : à chaque temps trouvé par MuScriptor, les oiseaux qui jouent
  // pendant ce temps dansent un temps, à la vitesse du temps en cours.
  const beats = current.beats || [];
  beats.forEach((at, i) => {
    const next = beats[i + 1] ?? (i > 0 ? at + (at - beats[i - 1]) : at + 0.5);
    const bpm = 60 / Math.max(0.2, next - at);
    scheduled.push(transport.schedule((time) => {
      Tone.getDraw().schedule(() => onBeat(bpm, at, next), time);
    }, at));
  });
  scheduled.push(transport.scheduleOnce((time) => Tone.getDraw().schedule(stop, time), current.duration + 0.5));

  transport.start();
  playing = true;
  listenBtn.classList.add('playing');
  listenBtn.setAttribute('aria-label', t('stop'));
  animate();
  scheduleHint();
}

function onBeat(bpm, from, to) {
  if (!playing) return;
  window.mubirdsPlayer.beatCount += 1;
  birds.forEach((b, i) => {
    const t = tracks[i];
    if (!b.perch.bird) return;
    if (!t.muted && playsBetween(t.spans, from, to)) b.perch.bird.beat(bpm);
    else b.perch.bird.idle(); // rien à jouer pendant ce temps : retour au repos
  });
}

function stop() {
  const transport = Tone.getTransport();
  transport.stop();
  for (const id of scheduled) transport.clear(id);
  scheduled = [];
  for (const t of tracks) {
    if (t.part) t.part.dispose();
    if (t.sound) t.sound.dispose();
    t.part = null;
    t.sound = null;
  }
  for (const b of birds) if (b.perch.bird) b.perch.bird.idle();
  cancelAnimationFrame(frame);
  hideHint();
  playing = false;
  listenBtn.classList.remove('playing');
  listenBtn.setAttribute('aria-label', t('play'));
  drawScores(0);
}

listenBtn.addEventListener('click', () => (playing ? stop() : play()));
// Changer de style d'oiseaux : on refait les oiseaux, sans arrêter la musique ;
// les nouveaux dansent dès le temps suivant.
window.addEventListener('mubirds:kind', () => { if (current) buildBirds(); });
// Changer de langue : la ligne d'info et le bouton lecture suivent.
window.addEventListener('mubirds:lang', () => {
  showInfo();
  if (!hintEl.hidden) hintEl.textContent = hintText();
  listenBtn.setAttribute('aria-label', t(playing ? 'stop' : 'play'));
});
// La largeur des partitions suit celle de la fenêtre.
window.addEventListener('resize', () => { if (!playing) drawScores(0); });

// Accès pour les tests automatiques (Playwright).
window.mubirdsPlayer = {
  get tracks() { return tracks; },
  get birds() { return birds; },
  get current() { return current; },
  isPlaying: () => playing,
  playsBetween,
  beatCount: 0,
};
