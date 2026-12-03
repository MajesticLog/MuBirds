---
title: MuScriptor Birds demo
emoji: 🐦
colorFrom: yellow
colorTo: green
sdk: docker
app_port: 7860
license: mit
short_description: MuScriptor Birds demo — a personal project
thumbnail: https://huggingface.co/spaces/Potiron/MuBirds/resolve/main/web/preview.jpg
models:
  - MuScriptor/muscriptor-small
  - MuScriptor/muscriptor-medium
---

# MuBirds — MuScriptor Birds demo

*A personal project with MuScriptor, the music transcription model by Kyutai and Mirelo.*

**▶ [Have a look](https://potiron-mubirds.hf.space)**

<p align="center"><img src="docs/demo.gif" alt="Four birds dancing above their scores on the song Galway" width="420"></p>

[MuScriptor](https://github.com/muscriptor/muscriptor), an open model by Kyutai and Mirelo, transcribes a mixed song into one score per instrument. Each instrument becomes a bird that dances while its part plays, with its score scrolling underneath. Click a bird to silence it.

Try the example songs, or upload 60 seconds of your own: while MuScriptor works, an animation shows what it does (the song cut into 5-second blocks, each one split into instrument tracks). Switch between the small and medium models. The page is in English and French (browser language, or the FR/EN button).

## How it works

- **Page** (`web/`): plain HTML, CSS and JavaScript. Sound with [Tone.js](https://tonejs.github.io/); birds drawn and animated in SVG and CSS.
- **Server** (`server/`): FastAPI, in a Docker Hugging Face Space. It serves the page, receives a song (10 MB and 60 seconds at most, one analysis at a time), transcribes it with MuScriptor small or medium and returns a JSON of notes, tempo and beats. Uploaded files are deleted after processing.
- The example songs are analysed in advance (`tools/make_examples.py`, which has the Space analyse them), so they play instantly without using the model.

## Run locally

```bash
uv venv .venv --python 3.12
uv pip install --python .venv -r requirements.txt
.venv/bin/python -m uvicorn server.app:app --port 7860   # Windows: .venv\Scripts\python
```

Then open http://127.0.0.1:7860. ffmpeg must be installed. Without MuScriptor installed locally, the example songs work and uploads are politely refused.

Tests (Playwright: Chromium, Firefox, mobile emulation):

```bash
npm install
npx playwright install
npx playwright test
```

## Credits

- **MuScriptor**: Kyutai and Mirelo. [Repository](https://github.com/muscriptor/muscriptor), [models on Hugging Face](https://huggingface.co/MuScriptor), [paper](https://arxiv.org/abs/2607.08168). Code under the MIT license, weights under CC BY-NC 4.0.
- **SVG birds** (on the page): made by the author with ChatGPT, Gemini and Claude.
- **Drawn birds** (Lottie, in the repository and the `/anim-test/` page only): drawings and animations (Glaxnimate) by the author.
- **Fonts**: [Fraunces](https://github.com/undercasetype/Fraunces) and [DM Sans](https://github.com/googlefonts/dm-fonts), under the SIL Open Font License 1.1 (licenses in `web/fonts/`).
- **Example songs** (first 60 seconds, with a fade-out): Kevin MacLeod ([incompetech.com](https://incompetech.com)), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):
  "Adeste Fideles (Shorter)", "Fuzzball Parade", "Galway", "Island Meet and Greet", "Magic Escape Room", "Verano Sensual".

## License

MuBirds code: MIT (see `LICENSE`). The MuScriptor weights remain under CC BY-NC 4.0: no commercial use.

## Citing MuScriptor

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
