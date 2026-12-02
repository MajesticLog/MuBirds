---
title: MuBirds
emoji: 🐦
colorFrom: yellow
colorTo: green
sdk: docker
app_port: 7860
license: mit
short_description: Each instrument of a song becomes a whistling bird
models:
  - MuScriptor/muscriptor-small
  - MuScriptor/muscriptor-medium
---

# MuBirds

*Un oiseau, un air. — One bird, one tune.*

Chaque instrument d'un morceau devient un oiseau qui siffle sa partie. La page existe en français et en anglais (langue du navigateur, ou bouton FR/EN).

MuBirds est une démo web construite sur [MuScriptor](https://github.com/muscriptor/muscriptor), un modèle open source de Kyutai et Mirelo qui transcrit un morceau mixé en une partition par instrument. Les oiseaux rejouent ces partitions : on peut faire taire chacun d'eux et comparer avec le morceau original.

> Projet personnel construit sur un modèle ouvert, pas une démo officielle de Kyutai ou de Mirelo.

**État : en construction.** On peut écouter les morceaux d'exemple ou envoyer un morceau : un oiseau par instrument, sa partition dessous, des sons provisoires en attendant le sifflement.

## Comment ça marche

- **Page** (`web/`) : HTML, CSS et JavaScript simples. Son avec [Tone.js](https://tonejs.github.io/), oiseaux animés avec [lottie-web](https://github.com/airbnb/lottie-web) ou en SVG et CSS.
- **Serveur** (`server/`) : FastAPI, dans un Space Hugging Face de type Docker. Il sert la page, reçoit un morceau (10 Mo et 60 secondes au maximum, une analyse à la fois), le transcrit et renvoie un JSON de notes. Les fichiers envoyés sont supprimés après traitement.
- Les morceaux d'exemple sont préparés à l'avance (`tools/make_examples.py`, qui les fait analyser par le Space) et ne sollicitent pas le modèle.

## Lancer en local

```bash
uv venv .venv --python 3.12
uv pip install --python .venv -r requirements.txt
.venv/bin/python -m uvicorn server.app:app --port 7860   # Windows : .venv\Scripts\python
```

Puis ouvrir http://127.0.0.1:7860. ffmpeg doit être installé.

Tests (Playwright, Chromium, Firefox, simulations mobiles) :

```bash
npm install
npx playwright install
npx playwright test
```

## Crédits

- **MuScriptor** : Kyutai et Mirelo. [Dépôt](https://github.com/muscriptor/muscriptor), [modèles sur Hugging Face](https://huggingface.co/MuScriptor), [article](https://arxiv.org/abs/2607.08168). Code sous licence MIT, poids sous licence CC BY-NC 4.0.
- **Oiseaux dessinés** : dessins et animations (Glaxnimate) de l'autrice du projet.
- **Oiseaux SVG** : créés par l'autrice du projet avec ChatGPT, Gemini et Claude.
- **Polices** : [Fraunces](https://github.com/undercasetype/Fraunces) et [DM Sans](https://github.com/googlefonts/dm-fonts), sous SIL Open Font License 1.1 (licences dans `web/fonts/`).
- **Morceaux d'exemple** (60 premières secondes, avec un fondu) : Kevin MacLeod ([incompetech.com](https://incompetech.com)), sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) :
  "Adeste Fideles (Shorter)", "Fuzzball Parade", "Galway", "Island Meet and Greet", "Magic Escape Room", "Verano Sensual".

## Licence

Code de MuBirds : MIT (voir `LICENSE`). Les poids de MuScriptor restent sous licence CC BY-NC 4.0 : pas d'usage commercial.

## Citation de MuScriptor

```bibtex
@misc{rouard2026muscriptoropenmodelmultiinstrument,
      title={MuScriptor: An Open Model for Multi-Instrument Music Transcription},
      author={Simon Rouard and Michael Krause and Axel Roebel and Carl-Johann Simon-Gabriel and Alexandre Défossez},
      year={2026},
      eprint={2607.08168},
      archivePrefix={arXiv},
      primaryClass={cs.SD},
      url={https://arxiv.org/abs/2607.08168},
}
```
