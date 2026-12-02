"""Passage du morceau au modèle et conversion au format JSON de la page.

Phase 0 : le modèle n'est pas encore branché. Cette fonction refuse
clairement au lieu de renvoyer des notes inventées. MuScriptor (et ses temps)
seront branchés ici en phase 1 puis 5, sans changer le reste du serveur.
"""

from pathlib import Path


class TranscriptionUnavailable(Exception):
    """Le modèle n'est pas disponible : message montré tel quel dans la page."""


def model_status() -> str:
    """État du modèle, affiché par la page : 'absent', 'chargement' ou 'prêt'."""
    return "absent"


def transcribe(wav_path: Path, info: dict) -> dict:
    raise TranscriptionUnavailable(
        "La transcription n'est pas encore branchée sur ce serveur. "
        "Les morceaux d'exemple fonctionnent sans elle."
    )
