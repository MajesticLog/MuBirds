// Partition défilante d'une piste, dessinée dans un canvas sous son oiseau.
// Chaque note est un trait horizontal : hauteur en vertical, durée en
// horizontal. La batterie : de petites marques verticales. Le curseur (le
// moment joué) est fixe au milieu ; les notes défilent de droite à gauche.

const SCORE_WINDOW = 6; // secondes visibles

function createScore(canvas, track, color) {
  const notes = track.notes;
  const drums = track.instrument === 'drums';
  // Hauteurs extrêmes de la piste, pour utiliser toute la hauteur du canvas.
  let low = Math.min(...notes.map((n) => n.pitch));
  let high = Math.max(...notes.map((n) => n.pitch));
  if (high - low < 12) { const mid = (low + high) / 2; low = mid - 6; high = mid + 6; }

  const ctx = canvas.getContext('2d');

  // t : position de lecture en secondes ; muted : partition atténuée.
  function draw(t, muted = false) {
    // Taille réelle en pixels (écrans à haute densité compris).
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.clearRect(0, 0, w, h);

    const from = t - SCORE_WINDOW / 2;
    const pxPerSec = w / SCORE_WINDOW;
    const pad = 3 * ratio;
    const noteH = Math.max(2 * ratio, Math.min(5 * ratio, (h - 2 * pad) / (high - low + 1)));
    const y = (pitch) => pad + (1 - (pitch - low) / (high - low)) * (h - 2 * pad - noteH);

    ctx.globalAlpha = muted ? 0.25 : 1;
    ctx.fillStyle = color;
    for (const n of notes) {
      const end = n.start + n.duration;
      if (end < from || n.start > from + SCORE_WINDOW) continue;
      const x = (n.start - from) * pxPerSec;
      const sounding = n.start <= t && t < Math.max(end, n.start + 0.1);
      ctx.globalAlpha = (muted ? 0.25 : 1) * (sounding ? 1 : 0.55);
      if (drums) {
        ctx.fillRect(x, y(n.pitch) - noteH, Math.max(1.5 * ratio, 2), noteH * 2.5);
      } else {
        ctx.fillRect(x, y(n.pitch), Math.max((n.duration) * pxPerSec, 2 * ratio), noteH);
      }
    }

    // Le curseur : le moment joué.
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#252220';
    ctx.fillRect(Math.round(w / 2), 0, Math.max(1, ratio), h);
    ctx.globalAlpha = 1;
  }

  return { draw };
}
