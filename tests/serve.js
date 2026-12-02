// Mini-serveur de fichiers pour les tests Playwright (Node seul, sans dépendance).
// Sert le dossier web/ sur http://127.0.0.1:8123.
// Remplace `python -m http.server`, qui coupait parfois la connexion
// en plein envoi des fichiers Lottie (ERR_CONNECTION_RESET).
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', 'web');
const PORT = 8123;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath.endsWith('/')) urlPath += 'index.html';
  const file = path.join(ROOT, urlPath);
  // Refuser tout chemin qui sortirait de web/.
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Content-Length': data.length,
    });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`web/ servi sur http://127.0.0.1:${PORT}`));
