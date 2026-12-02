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
    throw new Error(detail || `Le serveur a répondu ${response.status}.`);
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

kindBtn.addEventListener('click', () => {
  closeBubbles();
  const kind = kindBtn.dataset.kind === 'lottie' ? 'svg' : 'lottie';
  kindBtn.dataset.kind = kind;
  const label = kind === 'lottie' ? 'Oiseaux dessinés' : 'Oiseaux SVG';
  kindBtn.dataset.tip = label;
  kindBtn.setAttribute('aria-label', `Style d'oiseaux : ${kind === 'lottie' ? 'dessinés' : 'SVG'}`);
  window.dispatchEvent(new CustomEvent('mubirds:kind', { detail: kind }));
});

let modelStates = {}; // état de chaque taille, donné par le serveur
const MODEL_TEXT = { small: 'Modèle small : rapide', medium: 'Modèle medium : plus juste, plus lent' };
const STATE_TEXT = { chargement: ' (se réveille)', erreur: ' (indisponible)' };
function updateModelTip() {
  const size = modelBtn.dataset.size;
  modelBtn.dataset.tip = MODEL_TEXT[size] + (STATE_TEXT[modelStates[size]] || '');
}
modelBtn.addEventListener('click', () => {
  closeBubbles();
  const size = modelBtn.dataset.size === 'small' ? 'medium' : 'small';
  modelBtn.dataset.size = size;
  modelBtn.querySelector('.badge').textContent = size === 'small' ? 'S' : 'M';
  modelBtn.setAttribute('aria-label', `Modèle : ${size}`);
  updateModelTip();
  window.dispatchEvent(new CustomEvent('mubirds:size', { detail: size }));
});
function selectedSize() { return modelBtn.dataset.size; }

// --- État du serveur -------------------------------------------------------

// Un Space gratuit s'endort sans visite. Si la page s'affiche, le serveur est
// réveillé ; les modèles, eux, peuvent encore être en train de se charger.
// Le message s'affiche dans la bulle « ton morceau », pas sur l'écran de repos.
async function checkHealth() {
  try {
    const health = await readJson(await fetch('/api/health'));
    modelStates = health.models || {};
    updateModelTip();
    if (Object.values(modelStates).includes('chargement')) setTimeout(checkHealth, 5000);
    if (health.model === 'chargement') {
      uploadNote.textContent = 'Le modèle se réveille, ça peut prendre une minute.';
    } else if (health.model === 'absent') {
      uploadNote.textContent = "L'analyse de morceaux n'est pas encore disponible. Les exemples arrivent bientôt.";
    } else if (health.model === 'erreur') {
      uploadNote.textContent = "Le modèle n'a pas pu démarrer : l'analyse de morceaux est indisponible pour l'instant.";
    } else {
      uploadNote.textContent = '';
    }
  } catch {
    uploadNote.textContent = 'Le serveur ne répond pas. Réessaie dans un instant.';
  }
}

// --- Choix du fichier (clic ou glisser-déposer) ----------------------------

let chosenFile = null;
function chooseFile(file) {
  chosenFile = file || null;
  dropEl.classList.toggle('chosen', !!chosenFile);
  dropText.textContent = chosenFile ? chosenFile.name : 'Dépose un fichier audio';
  dropHint.textContent = chosenFile ? '· touche pour en changer' : 'ou touche pour choisir';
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
  if (!file) return showStatus('Choisis un fichier audio.', { error: true });
  if (file.size > MAX_BYTES) return showStatus('Fichier trop lourd : 10 Mo au maximum.', { error: true });
  if (!rightsInput.checked) {
    return showStatus('Coche « je détiens les droits sur ce morceau ».', { error: true });
  }

  const data = new FormData();
  data.append('file', file);
  data.append('rights', 'oui');
  data.append('model', selectedSize());
  sendBtn.disabled = true;
  const previous = scene;
  closeBubbles();
  showAnalysis('Envoi du morceau…', '', null);
  try {
    const job = await readJson(await fetch('/api/transcribe', { method: 'POST', body: data }));
    const result = await followJob(job.job);
    showStatus('Les oiseaux ont fini d’écouter !');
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
    if (job.status === 'error') throw new Error(job.error);
    if (job.status === 'waiting') {
      showAnalysis('Les oiseaux attendent leur tour…',
        job.position === 1 ? 'Ton morceau est le prochain.' : `Position ${job.position} dans la file.`, null);
    } else if (job.progress) {
      const [done, total] = job.progress;
      showAnalysis('Les oiseaux écoutent ton morceau…', `${done} sur ${total} morceaux de 5 secondes`, job.progress);
    } else {
      showAnalysis('Les oiseaux écoutent ton morceau…', 'Sur ce serveur, compte quelques minutes.', null);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

// --- À propos ---------------------------------------------------------------

const about = document.getElementById('about');
document.getElementById('about-open').addEventListener('click', () => { closeBubbles(); about.showModal(); });

checkHealth();
