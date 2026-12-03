// Langues de la page : français et anglais.
// La langue est celle du navigateur (français si le navigateur est en
// français, anglais sinon), ou celle choisie avec le bouton FR/EN, retenue
// dans le navigateur (localStorage).
//
// Dans le HTML :
//   data-i18n="clé"                     → texte de l'élément
//   data-i18n-attr="aria-label:clé; data-tip:clé" → attributs
//   data-lang="fr" / data-lang="en"     → bloc affiché dans une seule langue (à-propos)
// Dans le JavaScript : t('clé', { n: 3 }) → texte, avec {n} remplacé.

const STRINGS = {
  fr: {
    'page.title': 'MuBirds — des oiseaux qui rejouent ta musique',
    'tagline': 'Un oiseau, un air.',
    'about': 'À propos',
    'lang.switch': 'English',
    'nav': 'Commandes',
    'examples.button': "Morceaux d'exemple",
    'upload.button': 'Ton morceau',
    'upload.aria': 'Envoyer ton morceau',
    'kind.lottie': 'Oiseaux dessinés',
    'kind.svg': 'Oiseaux SVG',
    'kind.aria.lottie': "Style d'oiseaux : dessinés",
    'kind.aria.svg': "Style d'oiseaux : SVG",
    'model.small': 'Modèle small : rapide',
    'model.medium': 'Modèle medium : plus juste, plus lent',
    'model.aria': 'Modèle : {size}',
    'model.loading': ' (se réveille)',
    'model.error': ' (indisponible)',
    'examples.title': 'Choisis un morceau',
    'examples.unavailable': 'Les exemples sont indisponibles.',
    'examples.notReady': "Cet exemple n'est pas encore prêt.",
    'upload.title': 'Ton morceau',
    'upload.drop': 'Dépose un fichier audio',
    'upload.pick': 'ou touche pour choisir',
    'upload.change': '· touche pour en changer',
    'upload.limits': "le début, 60 secondes au plus · 10 Mo · supprimé après l'analyse",
    'upload.rights': 'Je détiens les droits sur ce morceau',
    'upload.send': 'Faire écouter aux oiseaux',
    'health.loading': 'Le modèle se réveille, ça peut prendre une minute.',
    'health.absent': "L'analyse de morceaux n'est pas encore disponible. Les exemples arrivent bientôt.",
    'health.error': "Le modèle n'a pas pu démarrer : l'analyse de morceaux est indisponible pour l'instant.",
    'health.down': 'Le serveur ne répond pas. Réessaie dans un instant.',
    'err.noFile': 'Choisis un fichier audio.',
    'err.tooBig': 'Fichier trop lourd : 10 Mo au maximum.',
    'err.rights': 'Coche « je détiens les droits sur ce morceau ».',
    'err.server': 'Le serveur a répondu {status}.',
    'analysis.sending': 'Envoi du morceau…',
    'analysis.waiting': 'Les oiseaux attendent leur tour…',
    'analysis.next': 'Ton morceau est le prochain.',
    'analysis.position': 'Position {n} dans la file.',
    'analysis.listening': 'Les oiseaux écoutent ton morceau…',
    'analysis.progress': '{done} sur {total} morceaux de 5 secondes',
    'analysis.slow': 'Sur ce serveur, compte quelques minutes.',
    'analysis.done': 'Les oiseaux ont fini d’écouter !',
    'play': 'Écouter',
    'stop': 'Arrêter',
    'info.tempo': '{bpm} BPM',
    'info.noTempo': 'tempo non trouvé',
    'info.instruments': '{n} instrument',
    'info.instrumentsPlural': '{n} instruments',
    'info.hidden': ' (+ {n} non affiché)',
    'info.hiddenPlural': ' (+ {n} non affichés)',
    'info.noNotes': ' · aucune note trouvée',
    'result.switched': 'Résultat de muscriptor-{size}',
    'birds.error': 'Impossible de charger les oiseaux.',
    'sound.none': "Le son n'est pas disponible dans ce navigateur.",
    'sound.loading': 'Le son se charge encore. Réessaie dans un instant.',
    'credits.license': 'licence',
    'hint.click': 'Clique sur un oiseau pour le faire taire',
    'hint.tap': 'Touche un oiseau pour le faire taire',
    'close': 'Fermer',
  },
  en: {
    'page.title': 'MuBirds — birds that play your music back',
    'tagline': 'One bird, one tune.',
    'about': 'About',
    'lang.switch': 'Français',
    'nav': 'Controls',
    'examples.button': 'Example songs',
    'upload.button': 'Your song',
    'upload.aria': 'Send your song',
    'kind.lottie': 'Drawn birds',
    'kind.svg': 'SVG birds',
    'kind.aria.lottie': 'Bird style: drawn',
    'kind.aria.svg': 'Bird style: SVG',
    'model.small': 'Small model: fast',
    'model.medium': 'Medium model: more accurate, slower',
    'model.aria': 'Model: {size}',
    'model.loading': ' (waking up)',
    'model.error': ' (unavailable)',
    'examples.title': 'Pick a song',
    'examples.unavailable': 'Examples are unavailable.',
    'examples.notReady': 'This example is not ready yet.',
    'upload.title': 'Your song',
    'upload.drop': 'Drop an audio file',
    'upload.pick': 'or tap to choose',
    'upload.change': '· tap to change it',
    'upload.limits': 'the beginning, 60 seconds at most · 10 MB · deleted after analysis',
    'upload.rights': 'I own the rights to this song',
    'upload.send': 'Let the birds listen',
    'health.loading': 'The model is waking up, this can take a minute.',
    'health.absent': 'Song analysis is not available yet. Examples are coming soon.',
    'health.error': 'The model could not start: song analysis is unavailable for now.',
    'health.down': 'The server is not responding. Try again in a moment.',
    'err.noFile': 'Choose an audio file.',
    'err.tooBig': 'File too large: 10 MB at most.',
    'err.rights': 'Tick “I own the rights to this song”.',
    'err.server': 'The server answered {status}.',
    'analysis.sending': 'Sending your song…',
    'analysis.waiting': 'The birds are waiting their turn…',
    'analysis.next': 'Your song is next.',
    'analysis.position': 'Position {n} in the queue.',
    'analysis.listening': 'The birds are listening to your song…',
    'analysis.progress': '{done} of {total} five-second chunks',
    'analysis.slow': 'On this server, allow a few minutes.',
    'analysis.done': 'The birds are done listening!',
    'play': 'Play',
    'stop': 'Stop',
    'info.tempo': '{bpm} BPM',
    'info.noTempo': 'no tempo found',
    'info.instruments': '{n} instrument',
    'info.instrumentsPlural': '{n} instruments',
    'info.hidden': ' (+ {n} not shown)',
    'info.hiddenPlural': ' (+ {n} not shown)',
    'info.noNotes': ' · no notes found',
    'result.switched': 'muscriptor-{size} result',
    'birds.error': 'Could not load the birds.',
    'sound.none': 'Sound is not available in this browser.',
    'sound.loading': 'Sound is still loading. Try again in a moment.',
    'credits.license': 'license',
    'hint.click': 'Click a bird to silence it',
    'hint.tap': 'Tap a bird to silence it',
    'close': 'Close',
  },
};

// Messages du serveur (en français) et leur traduction anglaise.
const SERVER_MESSAGES_EN = {
  'Coche la case « je détiens les droits sur ce morceau ».': 'Tick “I own the rights to this song”.',
  'Fichier trop lourd : 10 Mo au maximum.': 'File too large: 10 MB at most.',
  'Le fichier est vide.': 'The file is empty.',
  'Le serveur est occupé. Réessaie dans quelques minutes.': 'The server is busy. Try again in a few minutes.',
  "Ce fichier n'est pas un fichier audio lisible.": 'This file is not a readable audio file.',
  "L'analyse de morceaux n'est pas disponible sur ce serveur. Les morceaux d'exemple fonctionnent sans elle.":
    'Song analysis is not available on this server. The example songs work without it.',
  'Travail inconnu ou expiré.': 'Unknown or expired job.',
};

function initialLang() {
  try {
    const saved = localStorage.getItem('mubirds-lang');
    if (saved === 'fr' || saved === 'en') return saved;
  } catch { /* stockage indisponible : on suit le navigateur */ }
  return (navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

let lang = initialLang();

function t(key, vars = {}) {
  const text = STRINGS[lang][key] ?? STRINGS.fr[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? vars[name] : `{${name}}`));
}

// Message venu du serveur, traduit s'il est connu.
function serverText(message) {
  if (lang === 'en') {
    if (SERVER_MESSAGES_EN[message]) return SERVER_MESSAGES_EN[message];
    const wake = message.match(/^Le modèle (\w+) se réveille encore/);
    if (wake) return `The ${wake[1]} model is still waking up. Try again in a minute.`;
  }
  return message;
}

// Applique la langue à la page entière.
function applyLang() {
  document.documentElement.lang = lang;
  document.title = t('page.title');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    }
  }
  window.dispatchEvent(new CustomEvent('mubirds:lang', { detail: lang }));
}

function setLang(next) {
  lang = next;
  try { localStorage.setItem('mubirds-lang', lang); } catch { /* rien */ }
  applyLang();
}
