// Morceaux d'exemple : préparés à l'avance (voir tools/make_examples.py), ils
// s'écoutent tout de suite, sans analyse. La liste, les crédits et les
// licences viennent de data/examples.json.
//
// Un exemple est donné au lecteur exactement comme le résultat d'une analyse
// (évènement « mubirds:transcription »), avec l'extrait comme morceau original.

const exampleSelect = document.getElementById('example');
const creditsEl = document.getElementById('credits');
let examples = [];
let loadId = 0;

async function loadExampleList() {
  try {
    const response = await fetch('data/examples.json');
    examples = (await response.json()).examples;
  } catch (err) {
    console.error(err);
    exampleSelect.innerHTML = '<option>Indisponible</option>';
    return;
  }
  if (!examples.length) {
    exampleSelect.innerHTML = '<option>Aucun exemple</option>';
    return;
  }
  exampleSelect.innerHTML = examples.map((e) => `<option value="${e.id}">${e.title}</option>`).join('');
  exampleSelect.disabled = false;
  showCredits();
  // Le premier exemple est chargé d'emblée : les oiseaux sont déjà là,
  // le son attend le clic sur « Écouter ».
  loadExample(examples[0]);
}

// Crédits demandés par la licence CC BY 4.0, dans l'« À propos ».
function showCredits() {
  creditsEl.innerHTML = examples.map((e) => `<li><a href="${e.source_url}" target="_blank" rel="noopener">${e.credit}</a>,
    licence <a href="${e.license_url}" target="_blank" rel="noopener">${e.license}</a> (${e.excerpt}).</li>`).join('');
}

async function loadExample(example) {
  const myLoad = ++loadId;
  try {
    // Les résultats des deux tailles ; une taille pas encore préparée est sautée.
    const results = (await Promise.all(Object.entries(example.results).map(async ([size, url]) => {
      const response = await fetch(url);
      return response.ok ? [size, await response.json()] : null;
    }))).filter(Boolean);
    if (!results.length) throw new Error('aucun résultat préparé');
    const audio = await fetch(example.audio);
    if (!audio.ok) throw new Error(`extrait introuvable (${audio.status})`);
    const file = new File([await audio.blob()], `${example.id}.mp3`, { type: 'audio/mpeg' });
    if (myLoad !== loadId) return; // un autre exemple a été choisi entre-temps

    // small en dernier : c'est lui qui s'affiche d'abord.
    results.sort(([a], [b]) => (a === 'small' ? 1 : b === 'small' ? -1 : 0));
    for (const [, result] of results) {
      result.title = result.title || example.title;
      window.dispatchEvent(new CustomEvent('mubirds:transcription', { detail: { result, file } }));
    }
  } catch (err) {
    console.warn(`Exemple ${example.id} : ${err.message}`);
    if (myLoad === loadId) showStatus(`Cet exemple n'est pas encore prêt.`);
  }
}

exampleSelect.addEventListener('change', () => {
  const example = examples.find((e) => e.id === exampleSelect.value);
  if (example) loadExample(example);
});

loadExampleList();
