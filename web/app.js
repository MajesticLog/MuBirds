// Page MuBirds : état du serveur, envoi d'un morceau, suivi de l'analyse,
// panneau « à propos ». Le lecteur provisoire est dans player.js.
//
// La page ne parle au serveur qu'à travers trois adresses (voir server/app.py) :
//   GET  /api/health       le serveur répond-il ? le modèle est-il prêt ?
//   POST /api/transcribe   envoi du morceau → numéro de travail
//   GET  /api/jobs/{id}    où en est l'analyse ?

const statusEl = document.getElementById('status');
const form = document.getElementById('upload');
const fileInput = document.getElementById('file');
const rightsInput = document.getElementById('rights');
const sendBtn = document.getElementById('send');

const MAX_BYTES = 10 * 1024 * 1024; // même limite que le serveur
const POLL_MS = 2000;

function showStatus(text, { error = false } = {}) {
  statusEl.textContent = text;
  statusEl.classList.toggle('error', error);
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

// --- État du serveur -------------------------------------------------------

// Un Space gratuit s'endort sans visite. Si la page s'affiche, le serveur est
// réveillé ; le modèle, lui, peut encore être en train de se charger.
async function checkHealth() {
  try {
    const health = await readJson(await fetch('/api/health'));
    const states = health.models || {};
    showModelStates(states);
    // Une taille se charge encore (souvent medium, après small) : on reviendra voir.
    if (Object.values(states).includes('chargement')) setTimeout(checkHealth, 5000);
    if (health.model === 'chargement') {
      showStatus('Le modèle se réveille, ça peut prendre une minute. Les exemples marchent déjà.');
    } else if (health.model === 'absent') {
      showStatus("L'analyse de morceaux n'est pas encore disponible. Les exemples arrivent bientôt.");
    } else if (health.model === 'erreur') {
      showStatus("Le modèle n'a pas pu démarrer : l'analyse de morceaux est indisponible pour l'instant.", { error: true });
    } else {
      showStatus('');
    }
  } catch {
    showStatus('Le serveur ne répond pas. Réessaie dans un instant.', { error: true });
  }
}

// État de chaque taille à côté de son bouton (provisoire, pour comparer).
const STATE_TEXT = { chargement: '(se réveille)', erreur: '(indisponible)', 'prêt': '' };
function showModelStates(states) {
  for (const el of document.querySelectorAll('[data-state]')) {
    const state = states[el.dataset.state];
    el.textContent = state ? STATE_TEXT[state] ?? '' : '';
  }
}

// --- Envoi d'un morceau ----------------------------------------------------

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const file = fileInput.files[0];
  // Vérifications côté page : un message immédiat, sans attendre le serveur.
  if (!file) return showStatus('Choisis un fichier audio.', { error: true });
  if (file.size > MAX_BYTES) return showStatus('Fichier trop lourd : 10 Mo au maximum.', { error: true });
  if (!rightsInput.checked) {
    return showStatus('Coche la case « je détiens les droits sur ce morceau ».', { error: true });
  }

  const data = new FormData();
  data.append('file', file);
  data.append('rights', 'oui');
  data.append('model', document.querySelector('input[name="model"]:checked').value);
  sendBtn.disabled = true;
  showStatus('Envoi du morceau…');
  try {
    const job = await readJson(await fetch('/api/transcribe', { method: 'POST', body: data }));
    const result = await followJob(job.job);
    showStatus('Analyse terminée.');
    // Le lecteur (player.js) reçoit les notes et le morceau original, qui reste dans le navigateur.
    window.dispatchEvent(new CustomEvent('mubirds:transcription', { detail: { result, file } }));
  } catch (err) {
    showStatus(err.message, { error: true });
  } finally {
    sendBtn.disabled = false;
  }
});

// Demande toutes les 2 secondes où en est l'analyse, et l'affiche.
async function followJob(jobId) {
  for (;;) {
    const job = await readJson(await fetch(`/api/jobs/${jobId}`));
    if (job.status === 'done') return job.result;
    if (job.status === 'error') throw new Error(job.error);
    showStatus(job.status === 'waiting'
      ? `En attente : ${job.position === 1 ? 'ton morceau est le prochain' : `position ${job.position}`}.`
      : `Analyse en cours… ${job.progress ? `${job.progress[0]} sur ${job.progress[1]} morceaux de 5 s.` : 'sur ce serveur, compte plusieurs minutes.'}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

// --- À propos ---------------------------------------------------------------

const about = document.getElementById('about');
document.getElementById('about-open').addEventListener('click', () => about.showModal());

checkHealth();
