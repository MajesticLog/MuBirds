"""Fait analyser les morceaux d'exemple par le Space et range les résultats.

Pour chaque exemple de web/data/examples.json et chaque taille (small, medium),
envoie l'extrait au Space, attend la fin de l'analyse et écrit le JSON renvoyé
dans web/data/examples/<id>.<taille>.json. Les résultats déjà présents sont
gardés (relancer le script reprend là où il s'était arrêté).

Ce sont exactement les résultats qu'obtiendrait un visiteur du Space.
Python seul, sans dépendance. Durée : environ 8 minutes par morceau.

Usage : python tools/make_examples.py [--url https://potiron-mubirds.hf.space]
"""

import argparse
import json
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
SIZES = ("small", "medium")


def multipart(fields: dict, file_field: str, file_path: Path) -> tuple[bytes, str]:
    """Corps d'un envoi de formulaire avec un fichier (multipart/form-data)."""
    boundary = uuid.uuid4().hex
    parts = []
    for name, value in fields.items():
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
    parts.append(
        f'--{boundary}\r\nContent-Disposition: form-data; name="{file_field}"; filename="{file_path.name}"\r\n'
        f"Content-Type: audio/mpeg\r\n\r\n".encode()
    )
    parts.append(file_path.read_bytes())
    parts.append(f"\r\n--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def request_json(url: str, data: bytes | None = None, content_type: str | None = None) -> dict:
    req = urllib.request.Request(url, data=data, headers={"Content-Type": content_type} if content_type else {})
    with urllib.request.urlopen(req, timeout=120) as response:
        return json.load(response)


def analyse(base: str, audio: Path, size: str) -> dict:
    # La file peut être pleine (503) : on réessaie un peu plus tard.
    while True:
        body, ctype = multipart({"rights": "oui", "model": size}, "file", audio)
        try:
            job = request_json(f"{base}/api/transcribe", body, ctype)
            break
        except urllib.error.HTTPError as err:
            if err.code != 503:
                raise
            print("    serveur occupé, nouvel essai dans 60 s")
            time.sleep(60)
    start = time.time()
    last = None
    while True:
        state = request_json(f"{base}/api/jobs/{job['job']}")
        shown = (state["status"], state.get("position"), tuple(state.get("progress") or ()))
        if shown != last:
            print(f"    {round(time.time() - start)} s : {state['status']} {state.get('progress') or ''}")
            last = shown
        if state["status"] == "done":
            return state["result"]
        if state["status"] == "error":
            raise RuntimeError(state["error"])
        time.sleep(5)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="https://potiron-mubirds.hf.space")
    args = parser.parse_args()
    base = args.url.rstrip("/")

    index = json.loads((WEB / "data" / "examples.json").read_text(encoding="utf-8"))
    for example in index["examples"]:
        for size in SIZES:
            target = WEB / example["results"][size]
            if target.exists():
                print(f"{example['title']} ({size}) : déjà fait")
                continue
            print(f"{example['title']} ({size}) :")
            result = analyse(base, WEB / example["audio"], size)
            result["title"] = example["title"]
            target.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8", newline="\n")
            notes = sum(len(t["notes"]) for t in result["tracks"])
            print(f"    écrit : {len(result['tracks'])} instrument(s), {notes} notes, {result['timing']}")


if __name__ == "__main__":
    main()
