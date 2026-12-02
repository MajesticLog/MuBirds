// Correction, au chargement, d'une particularité des exports Glaxnimate.
// Le fichier Lottie n'est pas modifié : seule la copie en mémoire l'est.
//
// Le problème : dans Glaxnimate, l'opacité des yeux est animée sur un groupe.
// À l'export, ce groupe devient un calque « null » (invisible, type 3) qui sert
// de parent aux images. En Lottie, un enfant hérite de la position, de la
// rotation et de l'échelle de son parent, mais PAS de son opacité. Les images
// des yeux restaient donc toujours visibles.
//
// La correction : pour chaque image (type 2) dont le parent est un calque null
// avec une opacité animée, on recopie cette animation d'opacité sur l'image.
// On ne touche pas aux images qui ont déjà leur propre opacité animée.
function fixParentOpacity(animationData) {
  const byIndex = new Map(animationData.layers.map((layer) => [layer.ind, layer]));
  for (const layer of animationData.layers) {
    if (layer.ty !== 2 || layer.parent === undefined) continue;
    const parent = byIndex.get(layer.parent);
    const parentOpacity = parent && parent.ty === 3 && parent.ks && parent.ks.o;
    if (!parentOpacity || parentOpacity.a !== 1) continue; // opacité du parent non animée
    if (layer.ks.o && layer.ks.o.a === 1) continue; // l'image a déjà son animation
    layer.ks.o = structuredClone(parentOpacity);
  }
  return animationData;
}

// Charge un oiseau Lottie : lit le JSON, applique la correction, puis le
// confie à lottie-web. Renvoie une promesse de l'animation prête à jouer.
async function loadBird(container, url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Oiseau introuvable : ${url} (${response.status})`);
  const animationData = fixParentOpacity(await response.json());
  const anim = lottie.loadAnimation({
    container,
    renderer: 'svg',
    loop: true,
    autoplay: false,
    animationData,
  });
  await new Promise((resolve) => anim.addEventListener('DOMLoaded', resolve));
  return anim;
}
