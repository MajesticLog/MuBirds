// La branche : choisir les oiseaux, les placer, les créer.
// Partagé par la page principale et la branche de test (anim-test).
// Nécessite lottie-bird.js, fix-export.js, svg-birds-data.js et svg-bird.js.
//
// Chaque oiseau, quelle que soit sa sorte, répond aux mêmes ordres :
// beat(bpm), idle(), destroy(). Le reste de la page ne sait donc pas quelle
// sorte d'oiseau elle pilote.

// --- Oiseaux dessinés : modèles, variantes de couleur et de taille --------

// Deux modèles. Teinte moyenne du corps, mesurée sur les PNG des exports :
// sert à viser une teinte précise quelle que soit la base (voir lottieVariants).
// « facing » : le sens dans lequel le dessin regarde sans retournement.
const LOTTIE_MODELS = {
  green: { url: 'birds/greenBird.json', baseHue: 141, facing: 'right' },
  red: { url: 'birds/redBird.json', baseHue: 33, facing: 'left' },
};
// Hauteur des pieds dans l'image Lottie (en % depuis le haut), pour poser
// les oiseaux sur la branche et ancrer le changement de taille.
const LOTTIE_FEET = { green: '93%', red: '97%' };
// Même chose pour les oiseaux SVG (pattes vers y = 190 sur 220).
const SVG_FEET = '86%';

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

// Variante d'un oiseau dessiné. Le premier oiseau de chaque modèle (le premier
// vert, le premier rouge) garde ses couleurs d'origine et sa taille. Les
// suivants : une teinte de VARIANT_HUES (jamais deux fois la même) et une
// taille entre 0,8 et 1,2, tirées au hasard. « hue » : teinte finale du corps.
function lottieVariants(models) {
  const hues = shuffle(VARIANT_HUES);
  const modelUsed = new Set();
  return models.map((model) => {
    const baseHue = LOTTIE_MODELS[model].baseHue;
    if (!modelUsed.has(model)) {
      modelUsed.add(model);
      return { hueRotate: 0, scale: 1, hue: baseHue };
    }
    const targetHue = hues.pop();
    const hueRotate = Math.round((((targetHue - baseHue) % 360) + 360) % 360);
    const scale = Math.round((0.8 + Math.random() * 0.4) * 100) / 100; // 0,80 à 1,20
    return { hueRotate, scale, hue: targetHue };
  });
}

// Oiseaux dessinés : pour chaque nom, un modèle (vert ou rouge) et un sens
// (gauche ou droite), tirés au hasard. Si le sens voulu n'est pas celui du
// dessin, l'oiseau est retourné (miroir CSS ; le fichier Lottie n'est pas touché).
function lottieSpecs(names) {
  const models = mixOfTwo(names.length, 'green', 'red');
  const facings = mixOfTwo(names.length, 'left', 'right');
  const variants = lottieVariants(models);
  return names.map((name, i) => ({
    name,
    kind: 'lottie',
    model: models[i],
    facing: facings[i],
    flipped: facings[i] !== LOTTIE_MODELS[models[i]].facing,
    variant: variants[i],
    color: `hsl(${variants[i].hue}, 55%, 42%)`,
  }));
}

// --- Oiseaux SVG : chacun regarde le centre de la branche ----------------

// À gauche du centre, l'oiseau doit regarder à droite ; à droite du centre,
// à gauche ; au centre (nombre impair), peu importe.
function slotFacings(n) {
  const mid = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => (i < mid ? 'right' : i > mid ? 'left' : 'any'));
}

// Ordre d'apparition quand on en affiche moins de 7 (branche de test :
// alterne les deux sens, pour retourner le moins d'oiseaux possible).
const SVG_ORDER = ['Lavande', 'Vermillon', 'Rouge-gorge', 'Ocre', 'Rayé', 'Huppe rose', 'Olive'];

// Place n oiseaux SVG pris dans « order ». D'abord ceux dont le sens naturel
// convient, puis les autres : au centre sans retournement, ailleurs retournés.
function placeSvgBirds(n, order = SVG_ORDER) {
  const chosen = order.slice(0, n).map((name) => SVG_BIRDS.find((b) => b.name === name));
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

// Couleur principale d'un oiseau SVG : la première couleur de son corps qui
// n'est ni l'encre des contours ni le crème du ventre.
const SVG_NOT_BODY = ['#252220', '#F2E4CE'];
function svgBirdColor(def) {
  const body = def.svg.slice(def.svg.indexOf('bird__body-group'));
  for (const m of body.matchAll(/<path[^>]*fill="(#[0-9A-Fa-f]{6})"/g)) {
    if (!SVG_NOT_BODY.includes(m[1].toUpperCase())) return m[1];
  }
  return '#6b4f3a';
}

// n oiseaux SVG. random : oiseaux tirés au hasard (page principale) ; sinon
// dans l'ordre fixe SVG_ORDER (branche de test). names : nom du perchoir i
// (par défaut, le nom de l'oiseau) ; l'oiseau est choisi pour sa place.
function svgSpecs(n, { names = null, random = false } = {}) {
  const order = random ? shuffle(SVG_ORDER) : SVG_ORDER;
  return placeSvgBirds(n, order).map(({ def, flipped }, i) => ({
    name: names ? names[i] : def.name,
    kind: 'svg',
    def,
    birdName: def.name,
    flipped,
    facing: svgBirdFacing(def),
    idleDelay: -i * 0.45,
    color: svgBirdColor(def),
  }));
}

// --- Création des perchoirs ---------------------------------------------

// Crée un perchoir par description dans branchEl (vidé avant). Les oiseaux
// Lottie se chargent en parallèle. base : chemin vers web/ depuis la page
// (« » pour la page principale, « ../ » pour la branche de test).
// isCurrent() : renvoie faux si la branche a été reconstruite entre-temps.
async function createPerches(branchEl, specs, { base = '', isCurrent = () => true } = {}) {
  branchEl.innerHTML = '';
  branchEl.style.setProperty('--count', specs.length);
  const perches = specs.map((spec) => {
    const el = document.createElement('div');
    el.className = 'perch';
    el.dataset.name = spec.name;
    el.title = spec.name;
    el.style.setProperty('--bird-color', spec.color);
    el.innerHTML = `
      <div class="stage">
        <div class="variant"><div class="flip${spec.flipped ? ' flipped' : ''}"></div></div>
        <span class="zzz">z</span>
      </div>`;
    const variantEl = el.querySelector('.variant');
    if (spec.kind === 'lottie') {
      variantEl.style.setProperty('--feet', LOTTIE_FEET[spec.model]);
      variantEl.style.setProperty('--scale', spec.variant.scale);
      if (spec.variant.hueRotate) variantEl.style.filter = `hue-rotate(${spec.variant.hueRotate}deg)`;
    } else {
      variantEl.style.setProperty('--feet', SVG_FEET);
    }
    branchEl.appendChild(el);
    return { el, bird: null, muted: false, name: spec.name, spec };
  });

  await Promise.all(perches.map(async (perch) => {
    const holder = perch.el.querySelector('.flip');
    const bird = perch.spec.kind === 'lottie'
      ? await createLottieBird(holder, base + LOTTIE_MODELS[perch.spec.model].url)
      : createSvgBird(holder, perch.spec.def, { idleDelay: perch.spec.idleDelay });
    if (!isCurrent()) { bird.destroy(); return; }
    perch.bird = bird;
  }));
  return perches;
}
