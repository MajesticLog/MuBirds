// Un oiseau SVG (dessins et animations CSS de Zoé), piloté par les mêmes
// ordres que l'oiseau Lottie : beat(bpm), idle(), destroy().
// Nécessite birds/svg-birds-data.js (SVG_BIRDS) et birds/svg-birds.css.
//
// Fonctionnement des animations (dans svg-birds.css) :
// - idle tourne en continu (respiration, aile, queue) ;
// - la classe « beat » lance une animation d'un temps, dont la durée est la
//   variable CSS --beat ; on retire puis remet la classe à chaque temps ;
// - la classe « blink » fait cligner les yeux.

// Filtre « grain de papier », recopié du fichier de Zoé. Il doit exister une
// seule fois dans la page : les oiseaux y font référence par son id.
const SVG_BIRD_DEFS = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <filter id="paper-cut-grain" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.065" numOctaves="3" seed="12" result="noise" />
      <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.085 0" in="noise" result="coloredNoise" />
      <feComposite operator="in" in="coloredNoise" in2="SourceGraphic" result="clippedNoise" />
      <feBlend mode="multiply" in="SourceGraphic" in2="clippedNoise" />
    </filter>
  </defs>
</svg>`;

function ensureSvgBirdDefs() {
  if (document.getElementById('paper-cut-grain')) return;
  document.body.insertAdjacentHTML('afterbegin', SVG_BIRD_DEFS);
}

// Sens naturel du dessin : dir 1 = regarde à gauche, -1 = regarde à droite.
function svgBirdFacing(def) {
  return def.vars['--dir'] === 1 ? 'left' : 'right';
}

// idleDelay : décalage de la respiration, pour que les oiseaux ne respirent
// pas tous en même temps (comme dans le fichier d'origine).
function createSvgBird(container, def, { idleDelay = 0 } = {}) {
  ensureSvgBirdDefs();
  const style = Object.entries(def.vars).map(([k, v]) => `${k}:${v}`).join(';');
  container.innerHTML = `
    <svg viewBox="0 0 220 220" class="bird" style="${style};--idle-delay:${idleDelay.toFixed(2)}s">
      <g filter="url(#paper-cut-grain)">${def.svg}</g>
    </svg>`;
  const svg = container.querySelector('svg');

  // Quand l'animation d'un temps est finie, on retire la classe : l'oiseau
  // reprend tout seul son idle. Sans nouveau temps, il reste donc au repos.
  svg.addEventListener('animationend', (event) => {
    if (event.animationName === 'beatBody') svg.classList.remove('beat');
  });

  // Clignement au hasard, toutes les 2 à 6 secondes (comme l'original).
  let blinkTimer = null;
  function scheduleBlink() {
    blinkTimer = setTimeout(() => {
      svg.classList.add('blink');
      blinkTimer = setTimeout(() => {
        svg.classList.remove('blink');
        scheduleBlink();
      }, 200);
    }, 2000 + Math.random() * 4000);
  }
  scheduleBlink();

  return {
    kind: 'svg',
    svg,

    beat(bpm) {
      svg.style.setProperty('--beat', `${(60 / bpm).toFixed(3)}s`);
      svg.classList.remove('beat');
      void svg.getBoundingClientRect(); // force le navigateur à relancer l'animation
      svg.classList.add('beat');
    },

    // Rien à faire : le temps en cours se termine, puis la classe est retirée
    // (voir animationend) et l'oiseau revient au repos sans saut.
    idle() {},

    destroy() {
      clearTimeout(blinkTimer);
      container.innerHTML = '';
    },
  };
}
