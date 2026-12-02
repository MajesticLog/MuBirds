"""Passage du morceau à MuScriptor et conversion au format JSON de la page.

Le modèle est chargé une fois, dans un fil à part, au démarrage du serveur
(voir start_loading). Pendant ce temps la page affiche « le modèle se
réveille ». Si MuScriptor n'est pas installé (par exemple sur un ordinateur
de développement), l'état reste « absent » et l'analyse refuse clairement.

Ce que renvoie MuScriptor, et seulement ça (rien n'est inventé) :
- des notes : hauteur MIDI, début, fin, instrument (pas de vélocité, pas de
  confiance) ; la batterie a des frappes sans durée ;
- une grille rythmique calculée avec beat_this : tempo, temps, premier temps
  fort, nombre de temps par mesure (quand il est sûr).
"""

import logging
import os
import threading
import time
from pathlib import Path
from typing import Callable

log = logging.getLogger("mubirds")

# Taille du modèle : « small » par défaut (le seul qui tienne en temps sur le
# processeur gratuit, à vérifier) ; « medium » pour comparer. « none » : ne
# pas charger de modèle.
MODEL_SIZE = os.environ.get("MUBIRDS_MODEL", "small")


class TranscriptionUnavailable(Exception):
    """Le modèle n'est pas disponible : message montré tel quel dans la page."""


_state = {"status": "absent", "model": None, "error": None}


def model_status() -> str:
    """État du modèle, affiché par la page : 'absent', 'chargement', 'prêt' ou 'erreur'."""
    return _state["status"]


def start_loading() -> None:
    """Lance le chargement du modèle en arrière-plan, si MuScriptor est installé."""
    if MODEL_SIZE == "none":
        return
    try:
        import muscriptor  # noqa: F401  (seulement pour savoir s'il est installé)
    except ImportError:
        return
    _state["status"] = "chargement"
    threading.Thread(target=_load, daemon=True).start()


def _load() -> None:
    try:
        from muscriptor import TranscriptionModel

        t0 = time.perf_counter()
        # Le jeton HF_TOKEN (secret du Space) est lu par huggingface_hub
        # directement dans l'environnement : il n'apparaît pas dans le code.
        model = TranscriptionModel.load_model(MODEL_SIZE, device="cpu")
        # Télécharge aussi le petit modèle de beat_this dès maintenant, pour
        # que la première analyse ne l'attende pas.
        from beat_this.inference import Audio2Beats

        Audio2Beats(checkpoint_path="final0", device="cpu", dbn=False)
        _state["model"] = model
        _state["status"] = "prêt"
        log.warning("MuScriptor %s chargé en %.1f s", MODEL_SIZE, time.perf_counter() - t0)
    except Exception as exc:  # visible dans les journaux du Space
        _state["status"] = "erreur"
        _state["error"] = str(exc)
        log.exception("Échec du chargement de MuScriptor")


def transcribe(wav_path: Path, info: dict, progress: Callable[[int, int], None] | None = None) -> dict:
    """Transcrit le fichier WAV préparé et renvoie le JSON de la page."""
    model = _state["model"]
    if model is None:
        if _state["status"] == "chargement":
            raise TranscriptionUnavailable("Le modèle se réveille encore. Réessaie dans une minute.")
        raise TranscriptionUnavailable(
            "L'analyse de morceaux n'est pas disponible sur ce serveur. "
            "Les morceaux d'exemple fonctionnent sans elle."
        )

    from muscriptor import NoteEndEvent, NoteStartEvent
    from muscriptor.events import ProgressEvent

    timing = {}
    t0 = time.perf_counter()
    grid = model.detect_beat_grid_for(str(wav_path))  # None si aucun tempo trouvé
    timing["beats_seconds"] = round(time.perf_counter() - t0, 1)

    t1 = time.perf_counter()
    notes = []  # (instrument, hauteur, début, fin)
    for event in model.transcribe(str(wav_path)):
        if isinstance(event, ProgressEvent) and progress:
            progress(event.completed, event.total)
        elif isinstance(event, NoteEndEvent):
            start = event.start_event
            notes.append((start.instrument, start.pitch, start.start_time, event.end_time))
    timing["notes_seconds"] = round(time.perf_counter() - t1, 1)

    # MuScriptor note les débuts avec un petit retard constant (jusqu'à ~25 ms) ;
    # il le mesure lui-même contre les temps : on le retire, comme il le fait
    # pour ses fichiers MIDI.
    delay = 0.0
    if grid is not None:
        grid = grid.with_onset_delay([n[2] for n in notes])
        delay = grid.onset_delay or 0.0

    tracks = {}
    for instrument, pitch, start, end in sorted(notes, key=lambda n: n[2]):
        begin = max(0.0, start - delay)
        tracks.setdefault(instrument, []).append(
            {"pitch": pitch, "start": round(begin, 3), "duration": round(max(0.0, end - start), 3)}
        )

    result = {
        "duration": info["seconds"],
        "trimmed": info["trimmed"],
        "model": f"muscriptor-{MODEL_SIZE}",
        **_rhythm(grid, delay),
        "tracks": [{"instrument": name, "notes": n} for name, n in tracks.items()],
        "timing": timing,
    }
    log.warning(
        "Morceau de %.1f s : temps %.1f s, notes %.1f s, %d notes, %d instruments",
        info["seconds"], timing["beats_seconds"], timing["notes_seconds"], len(notes), len(tracks),
    )
    return result


def _rhythm(grid, delay: float) -> dict:
    """Tempo, temps et premiers temps de mesure, tels que MuScriptor les donne."""
    if grid is None:
        return {"bpm": None, "beats": [], "downbeats": [], "beats_per_bar": None}
    beats = [round(float(b), 3) for b in (grid.beats if grid.beats is not None else [])]
    downbeats = []
    if grid.beats_per_bar and beats:
        # Le premier temps de mesure est un des temps : on prend le plus proche,
        # puis un temps sur beats_per_bar.
        first = min(range(len(beats)), key=lambda i: abs(beats[i] - grid.first_downbeat))
        downbeats = beats[first % grid.beats_per_bar :: grid.beats_per_bar]
    return {
        "bpm": round(float(grid.bpm), 2),
        "steady": bool(grid.steady),
        "beats": beats,
        "downbeats": downbeats,
        "beats_per_bar": grid.beats_per_bar,
    }
