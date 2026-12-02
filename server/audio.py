"""Préparation du morceau envoyé : décodage, coupe à MAX_SECONDS, mono.

On passe par ffmpeg (installé dans l'image Docker) : il lit presque tous les
formats (mp3, wav, ogg, flac, m4a…). S'il ne sait pas lire le fichier, ce
n'est pas de l'audio utilisable, et on le dit clairement.
"""

import json
import subprocess
from pathlib import Path

# Durée maximale analysée. Les morceaux plus longs sont coupés : on garde le début.
MAX_SECONDS = 60


class AudioError(Exception):
    """Fichier illisible ou vide : le message est montré tel quel dans la page."""


def probe_duration(path: Path) -> float:
    """Durée en secondes, lue par ffprobe."""
    result = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
        capture_output=True, text=True, timeout=30,
    )
    try:
        return float(json.loads(result.stdout)["format"]["duration"])
    except (KeyError, ValueError, json.JSONDecodeError):
        raise AudioError("Ce fichier n'est pas un fichier audio lisible.")


def prepare_audio(source: Path, target: Path) -> dict:
    """Décode `source`, garde au plus MAX_SECONDS, écrit un WAV mono dans `target`.

    Renvoie la durée d'origine, la durée gardée et si le morceau a été coupé.
    """
    original = probe_duration(source)
    if original <= 0:
        raise AudioError("Ce fichier audio est vide.")
    result = subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(source),
         "-t", str(MAX_SECONDS), "-ac", "1", "-ar", "44100", str(target)],
        capture_output=True, text=True, timeout=120,
    )
    if result.returncode != 0 or not target.exists():
        raise AudioError("Ce fichier n'est pas un fichier audio lisible.")
    kept = probe_duration(target)
    return {
        "original_seconds": round(original, 2),
        "seconds": round(kept, 2),
        "trimmed": original > MAX_SECONDS + 0.05,
    }
