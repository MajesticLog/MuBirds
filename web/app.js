// Page MuBirds : état de la page, les 4 boutons et leurs bulles, envoi d'un
// morceau et suivi de l'analyse (l'œuf), panneau « à propos ».
// Le lecteur (oiseaux, partitions, son) est dans player.js ; les exemples dans examples.js.
//
// La page ne parle au serveur qu'à travers trois adresses (voir server/app.py) :
//   GET  /api/health       le serveur répond-il ? les modèles sont-ils prêts ?
//   POST /api/transcribe   envoi du morceau → numéro de travail
//   GET  /api/jobs/{id}    où en est l'analyse ?

const statusEl = document.getElementById('status');
const form = document.getElementById('upload');
const fileInput = document.getElementById('file');
const dropEl = document.getElementById('drop');
const dropText = document.getElementById('drop-text');
const dropHint = document.getElementById('drop-hint');
const rightsInput = document.getElementById('rights');
const sendBtn = document.getElementById('send');
const uploadNote = document.getElementById('upload-note');
const examplesBubble = document.getElementById('examples-bubble');
const examplesBtn = document.getElementById('open-examples');
const uploadBtn = document.getElementById('open-upload');
const kindBtn = document.getElementById('kind-btn');
const modelBtn = document.getElementById('model-btn');

const MAX_BYTES = 10 * 1024 * 1024; // même limite que le serveur
const POLL_MS = 2000;

// --- État de la page -------------------------------------------------------
// repos : titre et boutons seulement ; analyse : l'œuf ; birds : les oiseaux.

let scene = 'repos';
function setScene(name) {
  scene = name;
  document.body.classList.remove('s-repos', 's-analyse', 's-birds');
  document.body.classList.add(`s-${name}`);
}

// Petite bulle d'état. Sans « sticky », elle disparaît seule après quelques secondes.
let toastTimer = null;
function showStatus(text, { error = false, sticky = false } = {}) {
  clearTimeout(toastTimer);
  statusEl.textContent = text;
  statusEl.classList.toggle('error', error);
  statusEl.hidden = !text;
  if (text && !sticky) toastTimer = setTimeout(() => { statusEl.hidden = true; }, 6000);
}

// Lit la réponse JSON du serveur ; en cas d'erreur, renvoie son message.
async function readJson(response) {
  let body = null;
  try { body = await response.json(); } catch { /* réponse non JSON */ }
  if (!response.ok) {
    const detail = body && typeof body.detail === 'string' ? body.detail : null;
    throw new Error(detail ? serverText(detail) : t('err.server', { status: response.status }));
  }
  return body;
}

// Petit rebond d'un bouton quand on clique dessus.
function pop(button) {
  button.classList.remove('pop');
  void button.offsetWidth; // relance l'animation
  button.classList.add('pop');
}
document.querySelectorAll('.ib').forEach((b) => b.addEventListener('click', () => pop(b)));

// --- Les bulles « exemples » et « ton morceau » ----------------------------

const bubbles = [[examplesBtn, examplesBubble], [uploadBtn, form]];
function openBubble(button) {
  for (const [btn, bubble] of bubbles) {
    const open = btn === button && bubble.hidden;
    bubble.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  }
}
function closeBubbles() { openBubble(null); }
examplesBtn.addEventListener('click', () => openBubble(examplesBtn));
uploadBtn.addEventListener('click', () => openBubble(uploadBtn));
// Clic ailleurs ou touche Échap : on referme.
document.addEventListener('click', (event) => {
  if (!event.target.closest('.bubble, .dock')) closeBubbles();
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeBubbles(); });

// --- Style d'oiseaux et taille du modèle -----------------------------------

function updateKindLabel() {
  const kind = kindBtn.dataset.kind;
  kindBtn.dataset.tip = t(`kind.${kind}`);
  kindBtn.setAttribute('aria-label', t(`kind.aria.${kind}`));
}
kindBtn.addEventListener('click', () => {
  closeBubbles();
  kindBtn.dataset.kind = kindBtn.dataset.kind === 'lottie' ? 'svg' : 'lottie';
  updateKindLabel();
  window.dispatchEvent(new CustomEvent('mubirds:kind', { detail: kindBtn.dataset.kind }));
});

let modelStates = {}; // état de chaque taille, donné par le serveur
const STATE_KEY = { chargement: 'model.loading', erreur: 'model.error' };
function updateModelTip() {
  const size = modelBtn.dataset.size;
  modelBtn.dataset.tip = t(`model.${size}`) + (STATE_KEY[modelStates[size]] ? t(STATE_KEY[modelStates[size]]) : '');
  modelBtn.setAttribute('aria-label', t('model.aria', { size }));
}
modelBtn.addEventListener('click', () => {
  closeBubbles();
  const size = modelBtn.dataset.size === 'small' ? 'medium' : 'small';
  modelBtn.dataset.size = size;
  modelBtn.querySelector('.badge').textContent = size === 'small' ? 'S' : 'M';
  updateModelTip();
  window.dispatchEvent(new CustomEvent('mubirds:size', { detail: size }));
});
function selectedSize() { return modelBtn.dataset.size; }

// --- État du serveur -------------------------------------------------------

// Un Space gratuit s'endort sans visite. Si la page s'affiche, le serveur est
// réveillé ; les modèles, eux, peuvent encore être en train de se charger.
// Le message s'affiche dans la bulle « ton morceau », pas sur l'écran de repos.
let healthKey = null; // message d'état du serveur (clé de traduction), ou null
function showHealth() { uploadNote.textContent = healthKey ? t(healthKey) : ''; }
async function checkHealth() {
  try {
    const health = await readJson(await fetch('/api/health'));
    modelStates = health.models || {};
    updateModelTip();
    if (Object.values(modelStates).includes('chargement')) setTimeout(checkHealth, 5000);
    healthKey = { chargement: 'health.loading', absent: 'health.absent', erreur: 'health.error' }[health.model] || null;
  } catch {
    healthKey = 'health.down';
  }
  showHealth();
}

// --- Choix du fichier (clic ou glisser-déposer) ----------------------------

let chosenFile = null;
function chooseFile(file) {
  chosenFile = file || null;
  dropEl.classList.toggle('chosen', !!chosenFile);
  dropText.textContent = chosenFile ? chosenFile.name : t('upload.drop');
  dropHint.textContent = chosenFile ? t('upload.change') : t('upload.pick');
}
fileInput.addEventListener('change', () => chooseFile(fileInput.files[0]));
dropEl.addEventListener('dragover', (event) => { event.preventDefault(); dropEl.classList.add('over'); });
dropEl.addEventListener('dragleave', () => dropEl.classList.remove('over'));
dropEl.addEventListener('drop', (event) => {
  event.preventDefault();
  dropEl.classList.remove('over');
  chooseFile(event.dataTransfer.files[0]);
});

// --- Envoi d'un morceau ----------------------------------------------------

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const file = chosenFile;
  // Vérifications côté page : un message immédiat, sans attendre le serveur.
  if (!file) return showStatus(t('err.noFile'), { error: true });
  if (file.size > MAX_BYTES) return showStatus(t('err.tooBig'), { error: true });
  if (!rightsInput.checked) return showStatus(t('err.rights'), { error: true });

  const data = new FormData();
  data.append('file', file);
  data.append('rights', 'oui');
  data.append('model', selectedSize());
  sendBtn.disabled = true;
  const previous = scene;
  closeBubbles();
  showAnalysis(t('analysis.sending'), '', null);
  try {
    const job = await readJson(await fetch('/api/transcribe', { method: 'POST', body: data }));
    const result = await followJob(job.job);
    showStatus(t('analysis.done'));
    // Le lecteur (player.js) reçoit les notes et le morceau original, qui reste dans le navigateur.
    window.dispatchEvent(new CustomEvent('mubirds:transcription', { detail: { result, file } }));
  } catch (err) {
    setScene(previous === 'analyse' ? 'repos' : previous);
    showStatus(err.message, { error: true, sticky: true });
  } finally {
    sendBtn.disabled = false;
  }
});

// L'œuf : texte, détail, et un point par morceau de 5 secondes.
const analysisText = document.getElementById('analysis-text');
const analysisDetail = document.getElementById('analysis-detail');
const analysisDots = document.getElementById('analysis-dots');
function showAnalysis(text, detail, progress) {
  setScene('analyse');
  analysisText.textContent = text;
  analysisDetail.textContent = detail;
  if (progress) {
    const [done, total] = progress;
    if (analysisDots.children.length !== total) analysisDots.innerHTML = '<span></span>'.repeat(total);
    [...analysisDots.children].forEach((dot, i) => dot.classList.toggle('done', i < done));
  } else {
    analysisDots.innerHTML = '';
  }
}

// Demande toutes les 2 secondes où en est l'analyse, et l'affiche.
async function followJob(jobId) {
  for (;;) {
    const job = await readJson(await fetch(`/api/jobs/${jobId}`));
    if (job.status === 'done') return job.result;
    if (job.status === 'error') throw new Error(serverText(job.error));
    if (job.status === 'waiting') {
      showAnalysis(t('analysis.waiting'),
        job.position === 1 ? t('analysis.next') : t('analysis.position', { n: job.position }), null);
    } else if (job.progress) {
      const [done, total] = job.progress;
      showAnalysis(t('analysis.listening'), t('analysis.progress', { done, total }), job.progress);
    } else {
      showAnalysis(t('analysis.listening'), t('analysis.slow'), null);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

// --- À propos ---------------------------------------------------------------

const about = document.getElementById('about');
document.getElementById('about-open').addEventListener('click', () => { closeBubbles(); about.showModal(); });

// --- Langue -------------------------------------------------------------------

const langBtn = document.getElementById('lang-btn');
langBtn.addEventListener('click', () => setLang(lang === 'fr' ? 'en' : 'fr'));
// Textes que ce fichier gère lui-même, refaits à chaque changement de langue.
window.addEventListener('mubirds:lang', () => {
  langBtn.textContent = lang === 'fr' ? 'EN' : 'FR';
  updateKindLabel();
  updateModelTip();
  chooseFile(chosenFile);
  showHealth();
});
applyLang();

checkHealth();
