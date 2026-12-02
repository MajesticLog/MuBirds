// Dessin de la branche, en papier découpé (SVG), à la largeur exacte de la
// branche. Le haut de la branche reste presque plat : les pieds des oiseaux
// sont posés dessus. Grain de papier : le même filtre que les oiseaux SVG.
// Nécessite birds/svg-bird.js (ensureSvgBirdDefs). Redessinée quand la
// largeur change.

const BRANCH_ART_HEIGHT = 46;

// Suite de nombres pseudo-aléatoires toujours la même : la branche a le même
// dessin à chaque chargement (pour une largeur donnée).
function branchRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Une feuille, pointe vers la droite, à tourner et placer.
function branchLeaf(x, y, angle, size, color) {
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle}) scale(${size})">
    <path d="M0 0 C5 -6 13 -6 19 0 C13 6 5 6 0 0 Z" fill="${color}" />
    <path d="M1 0 L15 0" stroke="#f6efe2" stroke-opacity="0.35" stroke-width="0.8" fill="none" />
  </g>`;
}

function branchArtSvg(w) {
  const rand = branchRandom(7);
  // Bord haut : très légère ondulation (±1 px) ; épaisseur : 18 px à gauche, 8 à droite.
  const top = (x) => 1.5 + 0.6 * Math.sin(x / 41) + 0.4 * Math.sin(x / 97);
  const thick = (x) => 18 - 10 * (x / w) + 1.2 * Math.sin(x / 29) + 0.6 * Math.sin(x / 7.3);
  const tip = w - 10;
  const step = 8;
  const upper = [];
  const lower = [];
  for (let x = -8; x <= tip - 14; x += step) {
    upper.push(`${x.toFixed(1)} ${top(x).toFixed(1)}`);
    lower.unshift(`${x.toFixed(1)} ${(top(x) + thick(x)).toFixed(1)}`);
  }
  const yTip = top(tip) + 4;
  const body = `M${upper.join(' L')} Q${tip - 4} ${top(tip).toFixed(1)} ${tip} ${yTip.toFixed(1)} Q${tip - 6} ${(yTip + 4).toFixed(1)} ${tip - 14} ${(top(tip - 14) + thick(tip - 14)).toFixed(1)} L${lower.join(' L')} Z`;

  // Face inférieure plus sombre (le volume de la branche).
  const shadeLower = [];
  const shadeUpper = [];
  for (let x = -8; x <= tip - 16; x += step) {
    shadeUpper.push(`${x.toFixed(1)} ${(top(x) + thick(x) * 0.55).toFixed(1)}`);
    shadeLower.unshift(`${x.toFixed(1)} ${(top(x) + thick(x)).toFixed(1)}`);
  }
  const shade = `M${shadeUpper.join(' L')} L${shadeLower.join(' L')} Z`;

  // Reflet clair le long du dessus.
  const light = [];
  for (let x = 12; x <= tip - 40; x += step) light.push(`${x.toFixed(1)} ${(top(x) + 2).toFixed(1)}`);

  // Marques d'écorce : petits traits courbes, espacés de 40 à 80 px.
  let bark = '';
  for (let x = 20 + rand() * 30; x < tip - 30; x += 40 + rand() * 40) {
    const y = top(x) + thick(x) * (0.35 + rand() * 0.3);
    const len = 8 + rand() * 10;
    bark += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q${(len / 2).toFixed(1)} ${(-2 + rand() * 4).toFixed(1)} ${len.toFixed(1)} ${(rand() * 2 - 1).toFixed(1)}" />`;
  }

  // Nœuds : petites ellipses sombres, avec un cerne clair.
  let knots = '';
  for (let x = 90 + rand() * 60; x < tip - 60; x += 180 + rand() * 160) {
    const y = top(x) + thick(x) * 0.5;
    knots += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="4.5" ry="2.6" fill="#4a3424" opacity="0.7" />
      <ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="7" ry="4" fill="none" stroke="#b08a63" stroke-width="1" opacity="0.5" />`;
  }

  // Petits bouquets de feuilles qui pendent sous la branche, entre les oiseaux.
  const greens = ['#6f8f3e', '#88a34a', '#5a7a33'];
  let hanging = '';
  for (let x = 120 + rand() * 80; x < tip - 120; x += 150 + rand() * 120) {
    const y = top(x) + thick(x) - 2;
    hanging += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q2 6 -1 11" stroke="#5e4430" stroke-width="1.4" fill="none" stroke-linecap="round" />
      ${branchLeaf(x - 1, y + 10, 100 + rand() * 30, 0.95, greens[Math.floor(rand() * 3)])}
      ${branchLeaf(x + 1, y + 6, 40 + rand() * 30, 0.8, greens[Math.floor(rand() * 3)])}`;
  }

  // Deux rameaux feuillus, aux deux bouts (là où il n'y a pas d'oiseau).
  const leftX = 16;
  const rightX = tip - 34;
  const twigs = `
    <path d="M${leftX} ${(top(leftX) + 14).toFixed(1)} q-4 11 -12 20" stroke="#5e4430" stroke-width="2.6" fill="none" stroke-linecap="round" />
    ${branchLeaf(4, top(leftX) + 34, 115, 1.3, greens[0])}
    ${branchLeaf(leftX - 3, top(leftX) + 24, 70, 1.1, greens[1])}
    ${branchLeaf(leftX + 8, top(leftX) + 16, 30, 1.0, greens[2])}
    <path d="M${rightX} ${(top(rightX) + 8).toFixed(1)} q10 10 22 15" stroke="#5e4430" stroke-width="2.2" fill="none" stroke-linecap="round" />
    ${branchLeaf(rightX + 22, top(rightX) + 23, 20, 1.15, greens[1])}
    ${branchLeaf(rightX + 10, top(rightX) + 18, 95, 1.0, greens[0])}
    ${branchLeaf(tip - 4, yTip - 1, -15, 1.0, greens[2])}`;

  return `<svg class="branch-art" width="${w}" height="${BRANCH_ART_HEIGHT}" viewBox="0 0 ${w} ${BRANCH_ART_HEIGHT}" aria-hidden="true">
    <g filter="url(#paper-cut-grain)">
      ${twigs}
      ${hanging}
      <path d="${body}" fill="#7a5a40" />
      <path d="${shade}" fill="#5e4430" opacity="0.55" />
      <path d="M${light.join(' L')}" stroke="#b08a63" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.7" />
      <g stroke="#4a3424" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.6">${bark}</g>
      ${knots}
    </g>
  </svg>`;
}

// Pose le dessin sous les oiseaux de branchEl, et le refait quand la largeur change.
function attachBranchArt(branchEl) {
  ensureSvgBirdDefs();
  let lastWidth = 0;
  const draw = () => {
    const w = Math.round(branchEl.clientWidth);
    if (!w || w === lastWidth) return;
    lastWidth = w;
    const old = branchEl.parentNode.querySelector(':scope > .branch-art-holder');
    const holder = old || document.createElement('div');
    holder.className = 'branch-art-holder';
    holder.innerHTML = branchArtSvg(w);
    if (!old) branchEl.insertAdjacentElement('afterend', holder);
  };
  new ResizeObserver(draw).observe(branchEl);
  draw();
}
