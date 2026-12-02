// Un oiseau dessiné (Lottie exporté de Glaxnimate), piloté par trois ordres :
//   beat(bpm)  : danser un temps ;
//   idle()     : revenir au repos (après la fin du temps en cours, sans saut) ;
//   destroy()  : retirer l'oiseau de la page.
// Le code ne crée aucun mouvement : il choisit le segment, le moment et la vitesse.
// Nécessite lottie-web et birds/fix-export.js (loadBird).

// Attention : lottie-web n'affiche pas la dernière image d'un segment.
// [a, b] joue les images a à b - 1.
const LOTTIE_SEGMENTS = {
  // Repos : images 0 à 59 puis retour à 0 (l'image 60 a la même pose que 0).
  idle: [0, 60],
  // Un temps : images 61 à 90 incluse (90 a la même pose que 61).
  beat: [61, 91],
};
const LOTTIE_FPS = 30;
// De la pose 61 à la même pose en 90 : 29 intervalles d'image.
const LOTTIE_BEAT_CYCLE_FRAMES = 90 - 61;

// Vitesse pour que le cycle 61 → 90 dure exactement un temps.
// À vitesse 1, il dure 29 / 30 s ; un temps dure 60 / bpm s.
// À 120 BPM : 1,93 ; à 90 BPM : 1,45.
function lottieBeatSpeed(bpm) {
  return (LOTTIE_BEAT_CYCLE_FRAMES / LOTTIE_FPS) * (bpm / 60);
}

async function createLottieBird(container, url) {
  const anim = await loadBird(container, url);
  let dancing = false;
  let removeCompleteListener = null;

  function playIdle() {
    dancing = false;
    anim.loop = true;
    anim.setSpeed(1);
    anim.playSegments(LOTTIE_SEGMENTS.idle, true);
  }

  function cancelPendingIdle() {
    if (removeCompleteListener) {
      removeCompleteListener();
      removeCompleteListener = null;
    }
  }

  playIdle();

  return {
    kind: 'lottie',
    anim,

    // loop: false, pour que l'oiseau s'arrête sur l'image 90 (même pose que 61)
    // si le temps suivant arrive un peu tard, au lieu de recommencer seul.
    beat(bpm) {
      cancelPendingIdle();
      dancing = true;
      anim.loop = false;
      anim.setSpeed(lottieBeatSpeed(bpm));
      anim.playSegments(LOTTIE_SEGMENTS.beat, true);
    },

    // Retour au repos sans saut : on laisse finir le temps en cours
    // (il revient à la pose de départ), puis on lance idle.
    idle() {
      if (!dancing || removeCompleteListener) return;
      if (anim.isPaused) {
        playIdle();
        return;
      }
      removeCompleteListener = anim.addEventListener('complete', () => {
        cancelPendingIdle();
        playIdle();
      });
    },

    // Image absolue affichée (currentFrame est compté depuis le début du segment).
    absoluteFrame() {
      return anim.firstFrame + anim.currentFrame;
    },

    destroy() {
      cancelPendingIdle();
      anim.destroy();
    },
  };
}
