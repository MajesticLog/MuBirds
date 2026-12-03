// Instruments tenus par les oiseaux (page principale). Chaque oiseau reçoit
// le dessin de l'instrument de sa partition, tel que MuScriptor le nomme
// (un des 35 groupes du modèle). Dessins en SVG dans le style des oiseaux :
// aplats de la palette des oiseaux, contour encre, même grain papier.
// Les dessins regardent vers la gauche ; à droite, ils sont retournés (CSS).

const INK = '#252220';
const CREAM = '#F2E4CE';
// Contour encre commun à toutes les formes
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
// Un tube (trompette, saxophone…) : un trait encre large, puis un trait de couleur par-dessus.
const tube = (d, color, w = 9) =>
  `<path d="${d}" stroke="${INK}" stroke-width="${w + 6}" stroke-linecap="round" stroke-linejoin="round" fill="none" />` +
  `<path d="${d}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none" />`;

// Touches noires d'un clavier : x de chaque touche
const blackKeys = (xs, y, h) => xs.map((x) => `<rect x="${x}" y="${y}" width="4.5" height="${h}" fill="${INK}" />`).join('');

// Corps de guitare ou de violon : deux ronds fondus, vus de face, tête en haut.
const fiddleBody = (cx, top, rTop, rBot, gap, color) => {
  const yT = top + rTop;
  const yB = yT + gap;
  return `<path d="M${cx} ${top} C${cx + rTop * 1.4} ${top} ${cx + rTop * 1.3} ${yT + rTop * 0.6} ${cx + rTop * 0.75} ${(yT + yB) / 2}
    C${cx + rBot * 1.4} ${yB - rBot * 0.4} ${cx + rBot * 1.3} ${yB + rBot} ${cx} ${yB + rBot}
    C${cx - rBot * 1.3} ${yB + rBot} ${cx - rBot * 1.4} ${yB - rBot * 0.4} ${cx - rTop * 0.75} ${(yT + yB) / 2}
    C${cx - rTop * 1.3} ${yT + rTop * 0.6} ${cx - rTop * 1.4} ${top} ${cx} ${top} Z" fill="${color}" ${S} />`;
};

const INSTRUMENT_ART = {
  // Piano droit vu de face : caisse sombre, clavier crème
  piano: `
    <rect x="10" y="24" width="80" height="62" rx="7" fill="#3B352D" ${S} />
    <rect x="16" y="30" width="68" height="16" rx="3" fill="#2D3D7B" ${S} />
    <rect x="10" y="54" width="80" height="14" fill="${CREAM}" ${S} />
    ${blackKeys([20, 30, 44, 54, 64, 78], 54, 8)}
    <path d="M20 86 V94 M80 86 V94" ${S} fill="none" />`,
  // Clavier sur pied en X (piano électrique, orgue, synthés)
  keyboard: `
    <path d="M28 62 L72 94 M72 62 L28 94" ${S} stroke-width="4" fill="none" />
    <rect x="4" y="38" width="92" height="24" rx="5" fill="#9A8CC2" ${S} />
    <rect x="9" y="47" width="82" height="11" fill="${CREAM}" ${S} />
    ${blackKeys([17, 26, 40, 49, 58, 72, 81], 47, 6)}
    <circle cx="14" cy="43" r="1.8" fill="${INK}" /><circle cx="21" cy="43" r="1.8" fill="${INK}" />`,
  // Xylophone : lames de couleur sur deux rails, et une baguette
  xylophone: `
    <path d="M10 46 L92 56 M10 80 L92 70" ${S} stroke-width="4" fill="none" />
    ${[['#E65D28', 14, 38, 48], ['#F2B830', 28, 41, 42], ['#9FA95A', 42, 44, 36], ['#5479A8', 56, 46, 31], ['#F26B6C', 70, 48, 26], ['#9A8CC2', 82, 50, 22]]
      .map(([c, x, y, h]) => `<rect x="${x}" y="${y}" width="10" height="${h}" rx="2.5" fill="${c}" ${S} />`).join('')}
    <path d="M58 30 L86 8" ${S} fill="none" /><circle cx="56" cy="32" r="5" fill="${CREAM}" ${S} />`,
  // Harpe : cadre doré, cordes
  harp: `
    ${[30, 40, 50, 60, 70].map((x, i) => `<path d="M${x} ${26 + i * 4} V86" stroke="${INK}" stroke-width="1.6" />`).join('')}
    <path d="M18 94 L24 12 L30 14 L26 94 Z" fill="#EBA624" ${S} />
    <path d="M24 14 C44 8 64 24 86 18 C90 28 84 34 78 34 C60 34 44 24 28 26 Z" fill="#EBA624" ${S} />
    <path d="M14 94 H88" ${S} stroke-width="5" fill="none" />`,
  // Guitare acoustique, penchée
  guitar: `
    <g transform="rotate(-38 50 52)">
      <rect x="45.5" y="2" width="9" height="40" fill="#3B352D" ${S} />
      <rect x="43" y="-6" width="14" height="11" rx="3" fill="${INK}" />
      ${fiddleBody(50, 36, 13, 18, 20, '#EBA624')}
      <circle cx="50" cy="62" r="6" fill="${INK}" />
      <path d="M42 80 H58" ${S} stroke-width="4" fill="none" />
    </g>`,
  // Guitare électrique (et basse électrique), penchée
  electricGuitar: `
    <g transform="rotate(-38 50 52)">
      <rect x="46" y="0" width="8" height="46" fill="#3B352D" ${S} />
      <path d="M44 -6 H58 L56 6 H46 Z" fill="${INK}" />
      <path d="M50 40 C58 40 62 34 68 36 C72 38 66 50 68 58 C70 70 74 78 64 86 C56 92 44 92 36 86 C26 78 32 70 32 58 C32 48 26 40 32 36 C38 34 42 40 50 40 Z" fill="#F26B6C" ${S} />
      <rect x="42" y="56" width="16" height="5" rx="1.5" fill="${CREAM}" ${S} stroke-width="2" />
      <rect x="42" y="68" width="16" height="5" rx="1.5" fill="${CREAM}" ${S} stroke-width="2" />
    </g>`,
  // Violon (et alto, cordes) avec son archet
  violin: `
    <g transform="rotate(-30 50 50)">
      <rect x="46.5" y="6" width="7" height="34" fill="${INK}" />
      <circle cx="50" cy="6" r="5" fill="${INK}" />
      ${fiddleBody(50, 34, 11, 14, 22, '#E65D28')}
      <path d="M43 60 C41 64 45 66 43 70 M57 60 C59 64 55 66 57 70" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round" />
      <rect x="44" y="80" width="12" height="6" rx="2" fill="${INK}" />
    </g>
    <path d="M12 84 L90 30" ${S} stroke-width="3.5" fill="none" />
    <path d="M14 88 L92 34" stroke="${CREAM}" stroke-width="2" fill="none" stroke-linecap="round" />`,
  // Violoncelle et contrebasse : debout, avec la pique
  cello: `
    <rect x="46" y="2" width="8" height="40" fill="${INK}" />
    <path d="M45 2 C45 -4 55 -4 55 2" ${S} fill="${INK}" />
    ${fiddleBody(50, 28, 15, 20, 28, '#B8562B')}
    <path d="M41 60 C38 65 44 68 41 74 M59 60 C62 65 56 68 59 74" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round" />
    <rect x="44" y="82" width="12" height="6" rx="2" fill="${INK}" />
    <path d="M50 96 V100" ${S} stroke-width="4" fill="none" />`,
  // Trompette (et autres cuivres)
  trumpet: `
    ${tube('M14 52 H62', '#F2B830', 7)}
    ${tube('M30 52 C30 66 58 66 58 52', '#F2B830', 6)}
    <path d="M60 40 L92 28 L92 76 L60 64 Z" fill="#F2B830" ${S} />
    <ellipse cx="92" cy="52" rx="5" ry="24" fill="#EBA624" ${S} />
    ${[36, 44, 52].map((x) => `<rect x="${x - 2.5}" y="34" width="5" height="12" rx="1.5" fill="${CREAM}" ${S} stroke-width="2" />`).join('')}
    <rect x="6" y="47" width="9" height="10" rx="2" fill="${INK}" />`,
  // Saxophone
  sax: `
    ${tube('M30 8 C40 6 46 12 46 22 L46 70 C46 88 70 90 72 72 L72 64', '#F2B830', 11)}
    <path d="M60 60 L86 52 L84 70 L66 72 Z" fill="#F2B830" ${S} />
    <ellipse cx="85" cy="61" rx="4" ry="10" fill="#EBA624" ${S} />
    ${[34, 44, 54, 64].map((y) => `<circle cx="46" cy="${y}" r="3.2" fill="${CREAM}" ${S} stroke-width="2" />`).join('')}
    <rect x="22" y="4" width="10" height="8" rx="2" fill="${INK}" />`,
  // Clarinette, hautbois, basson : tube noir et clés argentées
  clarinet: `
    ${tube('M28 8 L66 80', '#3B352D', 9)}
    <path d="M60 74 L78 92 L62 98 Z" fill="#3B352D" ${S} />
    ${[[37, 26], [42, 36], [47, 45], [52, 55], [57, 64]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="${CREAM}" ${S} stroke-width="1.8" />`).join('')}`,
  // Flûte traversière
  flute: `
    ${tube('M8 60 L92 40', '#D8D2C8', 7)}
    ${[44, 54, 64, 74].map((x) => `<circle cx="${x}" cy="${60 - (x - 8) * 0.238}" r="2.6" fill="${INK}" />`).join('')}
    <ellipse cx="22" cy="56" rx="3" ry="2" fill="${INK}" />`,
  // Voix : micro sur pied
  mic: `
    <path d="M50 46 V92 M34 94 H66" ${S} stroke-width="4" fill="none" />
    <rect x="44" y="30" width="12" height="22" rx="4" fill="#3B352D" ${S} />
    <circle cx="50" cy="22" r="14" fill="#9A8CC2" ${S} />
    <path d="M40 18 H60 M38 24 H62 M44 12 V32 M50 9 V35 M56 12 V32" stroke="${INK}" stroke-width="1.6" />`,
  // Timbale : chaudron cuivré, peau crème
  timpani: `
    <path d="M14 46 C14 80 30 90 50 90 C70 90 86 80 86 46 Z" fill="#EBA624" ${S} />
    <ellipse cx="50" cy="46" rx="36" ry="9" fill="${CREAM}" ${S} />
    <path d="M28 86 L22 98 M72 86 L78 98" ${S} stroke-width="4" fill="none" />
    <path d="M60 30 L84 10" ${S} fill="none" /><circle cx="58" cy="32" r="5" fill="${CREAM}" ${S} />`,
  // Batterie : caisse claire, cymbale, baguettes
  drums: `
    <path d="M64 18 V60" ${S} stroke-width="3" fill="none" />
    <ellipse cx="66" cy="18" rx="26" ry="5" fill="#F2B830" ${S} transform="rotate(-10 66 18)" />
    <path d="M14 56 V80 C14 88 66 88 66 80 V56 Z" fill="#F26B6C" ${S} />
    <path d="M14 66 C14 72 66 72 66 66 M24 60 V84 M40 62 V86 M56 60 V84" stroke="${INK}" stroke-width="2" fill="none" />
    <ellipse cx="40" cy="56" rx="26" ry="7" fill="${CREAM}" ${S} />
    <path d="M30 52 L8 28 M48 52 L58 26" ${S} stroke-width="3.5" fill="none" />
    <path d="M30 86 L24 98 M50 86 L56 98" ${S} fill="none" />`,
};

// Groupes d'instruments de MuScriptor → dessin
const INSTRUMENT_OF = {
  acoustic_piano: 'piano',
  electric_piano: 'keyboard', organ: 'keyboard', synth_lead: 'keyboard', synth_pad: 'keyboard',
  chromatic_percussion: 'xylophone',
  orchestral_harp: 'harp',
  acoustic_guitar: 'guitar',
  clean_electric_guitar: 'electricGuitar', distorted_electric_guitar: 'electricGuitar', electric_bass: 'electricGuitar',
  acoustic_bass: 'cello', contrabass: 'cello', cello: 'cello',
  violin: 'violin', viola: 'violin', string_ensemble: 'violin', synth_strings: 'violin',
  trumpet: 'trumpet', trombone: 'trumpet', tuba: 'trumpet', french_horn: 'trumpet', brass_section: 'trumpet', orchestra_hit: 'trumpet',
  soprano_and_alto_sax: 'sax', tenor_sax: 'sax', baritone_sax: 'sax',
  oboe: 'clarinet', english_horn: 'clarinet', bassoon: 'clarinet', clarinet: 'clarinet',
  flutes: 'flute',
  voice: 'mic',
  timpani: 'timpani',
  drums: 'drums',
};

// Instruments à vent : dessinés avec l'embouchure à gauche ; retournés pour
// qu'elle soit du côté de l'oiseau (à droite quand l'instrument est à sa gauche).
const MOUTH_LEFT = ['trumpet', 'sax', 'clarinet', 'flute'];

function instrumentArt(instrument) {
  return INSTRUMENT_OF[instrument] || null;
}

// Ajoute l'instrument devant l'oiseau, du côté où il regarde ('left' / 'right').
// Instrument inconnu : rien (l'oiseau chante seul).
function addInstrument(stageEl, instrument, facing) {
  const art = instrumentArt(instrument);
  if (!art) return null;
  const el = document.createElement('div');
  el.className = `instrument ${facing}`;
  el.dataset.art = art;
  const drawing = MOUTH_LEFT.includes(art) ? `<g transform="translate(100 0) scale(-1 1)">${INSTRUMENT_ART[art]}</g>` : INSTRUMENT_ART[art];
  el.innerHTML = `<svg viewBox="-4 -8 108 112" aria-hidden="true"><g filter="url(#paper-cut-grain)">${drawing}</g></svg>`;
  stageEl.appendChild(el);
  return el;
}
