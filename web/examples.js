// Morceaux d'exemple : préparés à l'avance (voir tools/make_examples.py), ils
// s'écoutent tout de suite, sans analyse. La liste, les crédits et les
// licences viennent de data/examples.json.
//
// Un exemple est donné au lecteur exactement comme le résultat d'une analyse
// (évènement « mubirds:transcription »), avec l'extrait comme morceau original.
// Rien n'est chargé à l'ouverture : l'écran de repos reste vide.

const examplesList = document.getElementById('examples-list');
const creditsEl = document.getElementById('credits');
let examples = [];
let loadId = 0;

async function loadExampleList() {
  try {
    const response = await fetch('data/examples.json');
    examples = (await response.json()).examples;
  } catch (err) {
    console.error(err);
    examplesList.innerHTML = `<p class="small">${t('examples.unavailable')}</p>`;
    return;
  }
  examplesList.innerHTML = '';
  for (const example of examples) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.id = example.id;
    chip.textContent = example.title;
    chip.addEventListener('click', () => {
      closeBubbles();
      for (const c of examplesList.children) c.setAttribute('aria-current', String(c === chip));
      loadExample(example);
    });
    examplesList.appendChild(chip);
  }
  showCredits();
}

// Crédits demandés par la licence CC BY 4.0, dans l'« À propos ».
// L'extrait est décrit dans la langue de la page.
const EXCERPT = { fr: '60 premières secondes, fondu de 2 s', en: 'first 60 seconds, 2 s fade-out' };
function showCredits() {
  creditsEl.innerHTML = examples.map((e) => `<li><a href="${e.source_url}" target="_blank" rel="noopener">${e.credit}</a>,
    ${t('credits.license')} <a href="${e.license_url}" target="_blank" rel="noopener">${e.license}</a> (${EXCERPT[lang]}).</li>`).join('');
}
window.addEventListener('mubirds:lang', () => { if (examples.length) showCredits(); });

async function loadExample(example) {
  const myLoad = ++loadId;
  try {
    // Les résultats des deux tailles ; une taille pas encore préparée est sautée.
    const results = (await Promise.all(Object.values(example.results).map(async (url) => {
      const response = await fetch(url);
      return response.ok ? response.json() : null;
    }))).filter(Boolean);
    if (!results.length) throw new Error('aucun résultat préparé');
    const audio = await fetch(example.audio);
    if (!audio.ok) throw new Error(`extrait introuvable (${audio.status})`);
    const file = new File([await audio.blob()], `${example.id}.mp3`, { type: 'audio/mpeg' });
    if (myLoad !== loadId) return; // un autre exemple a été choisi entre-temps

    for (const result of results) {
      result.title = result.title || example.title;
      window.dispatchEvent(new CustomEvent('mubirds:transcription', { detail: { result, file } }));
    }
  } catch (err) {
    console.warn(`Exemple ${example.id} : ${err.message}`);
    if (myLoad === loadId) showStatus(t('examples.notReady'), { error: true });
  }
}

loadExampleList();
