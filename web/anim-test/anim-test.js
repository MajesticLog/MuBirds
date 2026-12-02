// Test d'animation, étape 1 : l'oiseau joue « idle » en boucle.
// Le code ne crée aucun mouvement : il choisit seulement quel segment
// de l'animation Glaxnimate jouer.

// Segments de l'export Glaxnimate (30 images par seconde).
const SEGMENTS = {
  idle: [0, 60], // repos, en boucle
  beat: [61, 90], // un temps de balancement (utilisé à l'étape 2)
};

const statusEl = document.getElementById('status');

// lottie-web charge le JSON et dessine l'oiseau en SVG dans #bird.
// autoplay: false, car c'est nous qui choisissons le segment à jouer.
const bird = lottie.loadAnimation({
  container: document.getElementById('bird'),
  renderer: 'svg',
  loop: true,
  autoplay: false,
  path: '../birds/greenBird.json',
});

// « DOMLoaded » : le fichier est lu et l'oiseau est prêt à être dessiné.
bird.addEventListener('DOMLoaded', () => {
  // true = démarrer ce segment tout de suite. Avec loop: true,
  // lottie-web reboucle sur ce segment au lieu de jouer les 180 images.
  bird.playSegments(SEGMENTS.idle, true);
  statusEl.textContent = 'Au repos (idle)';
});

bird.addEventListener('data_failed', () => {
  statusEl.textContent = "Impossible de charger l'oiseau.";
});

// Le bouton « Jouer » sera branché sur le métronome à l'étape 2.

// Accès pour les tests automatiques (Playwright).
window.birdTest = { bird, SEGMENTS };
