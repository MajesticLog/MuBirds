// Animation pendant l'analyse : ce que fait MuScriptor, en boucle.
//   1. « whole » : le morceau, en forme d'onde ;
//   2. « cut »   : découpé en blocs de 5 secondes (le modèle travaille bloc
//                  par bloc ; les blocs déjà analysés sont colorés) ;
//   3. « focus » : zoom sur le bloc en cours ;
//   4. « split » : ce bloc se sépare en pistes d'instruments.
//
// Ce qui vient des données : la forme d'onde est celle du fichier envoyé
// (si le navigateur sait le décoder ; sinon une forme générique), le nombre
// de blocs et l'avancement viennent du serveur dès qu'il les donne.
// Ce qui est illustratif : les pistes du zoom. Pendant l'analyse, on ne
// connaît pas encore les instruments ni les notes ; elles ne prétendent pas
// les montrer.

const modelAnim = (() => {
  const el = document.getElementById('model-anim');
  const BARS = 5; // barres par tuile dans la bande du morceau (épaisses, comme les icônes)
  const FINE = 30; // barres par bloc dans la bulle du zoom
  const MAX_SECONDS = 60; // le serveur ne garde que les 60 premières secondes
  // Couleurs de quelques oiseaux : les cartes de pistes ressemblent aux
  // partitions sous les oiseaux (teintées de leur couleur).
  const LANE_COLORS = ['#E65D28', '#5479A8', '#9FA95A', '#9A8CC2'];
  // Tuiles du morceau : les pastels des boutons de la page, à tour de rôle.
  const TILES = ['butter', 'wisteria', 'pink', 'lime', 'sky'];
  // Pointe de la bulle : distance minimale au bord, et zone (rayon du coin +
  // demi-largeur de la pointe) où le coin doit devenir presque droit.
  const TAIL_MIN = 18;
  const CORNER_ZONE = 40;
  const PHASES = [['whole', 1300], ['cut', 1300], ['focus', 1400], ['split', 2800]];
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  let source = null; // forme d'onde lue dans le fichier (0 à 1), ou null
  let peaks = null; // hauteur de chaque barre fine, FINE par bloc affiché
  let total = 12; // nombre de blocs de 5 s
  let done = 0; // blocs déjà analysés (donnés par le serveur)
  let progressKnown = false;
  let focus = -1; // bloc zoomé
  let phase = 0;
  let timer = null;
  let loadId = 0;

  // Forme générique (fichier illisible par le navigateur) : des vagues douces.
  function genericPeaks(n) {
    return Array.from({ length: n }, (_, i) => 0.35 + 0.3 * Math.abs(Math.sin(i * 0.7)) + 0.25 * Math.abs(Math.sin(i * 2.3 + 1)));
  }

  // Forme d'onde du fichier : le niveau maximal de chaque tranche, sur les
  // 60 premières secondes, ramené entre 0 et 1.
  async function filePeaks(file) {
    const ctx = new OfflineAudioContext(1, 1, 44100);
    const audio = await ctx.decodeAudioData(await file.arrayBuffer());
    const seconds = Math.min(audio.duration, MAX_SECONDS);
    const blocks = Math.max(1, Math.ceil(seconds / 5));
    const data = audio.getChannelData(0);
    const used = Math.floor(seconds * audio.sampleRate);
    const n = blocks * FINE;
    const out = new Array(n).fill(0);
    for (let b = 0; b < n; b++) {
      const from = Math.floor((b * used) / n);
      const to = Math.floor(((b + 1) * used) / n);
      let max = 0;
      for (let i = from; i < to; i += 16) max = Math.max(max, Math.abs(data[i]));
      out[b] = max;
    }
    const top = Math.max(...out) || 1;
    return { blocks, peaks: out.map((v) => v / top) };
  }

  // Ramène une forme d'onde à n barres (le serveur peut compter un bloc de
  // plus ou de moins que le navigateur).
  function resample(values, n) {
    return Array.from({ length: n }, (_, i) => values[Math.min(values.length - 1, Math.floor((i * values.length) / n))]);
  }

  function bars(values) {
    return values.map((v) => `<i style="--h:${Math.max(0.12, v).toFixed(2)}"></i>`).join('');
  }

  // Barres d'un bloc : fines pour le zoom, regroupées (maximum) pour la bande.
  function blockPeaks(k, fine) {
    const part = peaks.slice(k * FINE, (k + 1) * FINE);
    if (fine) return part;
    const g = FINE / BARS;
    return Array.from({ length: BARS }, (_, i) => Math.max(...part.slice(i * g, (i + 1) * g)));
  }

  // Le morceau : un bloc par tranche de 5 s, chacun avec ses barres.
  function renderSong() {
    peaks = source ? resample(source, total * FINE) : genericPeaks(total * FINE);
    // Inclinaison de chaque tuile : petite, alternée, comme les boutons du bas.
    const blocks = Array.from({ length: total }, (_, k) =>
      `<div class="block t-${TILES[k % TILES.length]}" style="--tilt:${k % 2 ? 2.5 : -2.5}deg">${bars(blockPeaks(k, false))}</div>`).join('');
    el.innerHTML = `
      <div class="song">${blocks}</div>
      <div class="zoom">
        <div class="zoom-wave"></div>
        <div class="lanes"></div>
      </div>`;
    markDone();
  }

  function markDone() {
    el.querySelectorAll('.block').forEach((b, k) => b.classList.toggle('done', k < done));
  }

  // Pistes illustratives, dessinées comme les partitions sous les oiseaux :
  // une bande teintée par instrument, des notes en traits fins.
  function lanes() {
    return LANE_COLORS.map((c, k) => {
      const notes = [];
      let x = 4 + Math.random() * 10;
      while (x < 90) {
        const w = 5 + Math.random() * 14;
        const strong = Math.random() < 0.4 ? ' class="on"' : '';
        notes.push(`<b${strong} style="left:${x.toFixed(1)}%;width:${w.toFixed(1)}%;top:${(22 + Math.random() * 44).toFixed(0)}%"></b>`);
        x += w + 3 + Math.random() * 10;
      }
      return `<div class="lane" style="--c:${c};--k:${k}">${notes.join('')}</div>`;
    }).join('');
  }

  // Choisit le bloc zoomé : celui en cours d'analyse si on le connaît, sinon
  // le suivant à chaque tour. Prépare la bulle du zoom, dont la pointe vise la tuile.
  function chooseFocus() {
    focus = progressKnown ? Math.min(done, total - 1) : (focus + 1) % total;
    el.querySelectorAll('.block').forEach((b, k) => b.classList.toggle('current', k === focus));
    el.querySelector('.zoom-wave').innerHTML = bars(blockPeaks(focus, true));
    el.querySelector('.lanes').innerHTML = lanes();
    // Pointe sous le centre de la tuile. Près d'un bord, le coin de la bulle
    // de ce côté devient presque droit (sinon la pointe chevauche l'arrondi),
    // et la pointe reste à 18 px au moins du bord.
    const zoom = el.querySelector('.zoom');
    const width = el.clientWidth || 440;
    const center = ((focus + 0.5) / total) * width;
    const tail = Math.min(width - TAIL_MIN, Math.max(TAIL_MIN, center));
    zoom.style.setProperty('--tail', `${tail.toFixed(1)}px`);
    zoom.classList.toggle('edge-left', center < CORNER_ZONE);
    zoom.classList.toggle('edge-right', center > width - CORNER_ZONE);
  }

  function step() {
    const [name, ms] = PHASES[phase];
    // Le bloc suivant se prépare au découpage, quand la bulle est déjà
    // refermée : son contenu change sans qu'on le voie.
    if (name === 'cut') chooseFocus();
    el.dataset.phase = name;
    phase = (phase + 1) % PHASES.length;
    timer = setTimeout(step, ms);
  }

  function run() {
    clearTimeout(timer);
    phase = 0;
    focus = -1;
    if (still.matches) { // pas de mouvement : l'image finale, sans boucle
      chooseFocus();
      el.dataset.phase = 'split';
      return;
    }
    step();
  }

  return {
    // Début d'une analyse : forme générique tout de suite, puis celle du fichier.
    start(file) {
      const myLoad = ++loadId;
      source = null;
      total = 12;
      done = 0;
      progressKnown = false;
      renderSong();
      run();
      if (!file || !window.OfflineAudioContext) return;
      filePeaks(file).then((r) => {
        if (myLoad !== loadId) return;
        source = r.peaks;
        if (!progressKnown) total = r.blocks;
        renderSong();
        run();
      }).catch(() => { /* fichier illisible ici : on garde la forme générique */ });
    },
    // Avancement donné par le serveur : [blocs faits, blocs au total].
    progress([d, t]) {
      progressKnown = true;
      done = d;
      if (t !== total) {
        total = t;
        renderSong();
        run();
      } else {
        markDone();
        // Bulle fermée et bloc déjà choisi pour ce tour : il vise tout de suite
        // le nouveau bloc en cours (pendant « whole », ce sera fait au découpage).
        if (el.dataset.phase === 'cut') chooseFocus();
      }
    },
    stop() {
      loadId++;
      clearTimeout(timer);
      timer = null;
      el.innerHTML = '';
      delete el.dataset.phase;
    },
  };
})();
