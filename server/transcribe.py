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

# Tailles du modèle à charger, dans l'ordre (la première est prête en premier
# et sert par défaut). « small,medium » : les deux, pour comparer dans la page.
# « none » : aucun modèle.
SIZES = [s.strip() for s in os.environ.get("MUBIRDS_MODEL", "small,medium").split(",") if s.strip()]
if SIZES == ["none"]:
    SIZES = []
DEFAULT_SIZE = SIZES[0] if SIZES else "small"


class TranscriptionUnavailable(Exception):
    """Le modèle n'est pas disponible : message montré tel quel dans la page."""


# Un état par taille : « chargement », « prêt » ou « erreur ».
_status: dict[str, str] = {}
_models: dict = {}


def models_status() -> dict[str, str]:
    """État de chaque taille de modèle (vide si MuScriptor n'est pas installé)."""
    return dict(_status)


def model_status() -> str:
    """État résumé, affiché par la page : 'absent', 'chargement', 'prêt' ou 'erreur'.
    « prêt » dès qu'une taille au moins est prête."""
    states = set(_status.values())
    for state in ("prêt", "chargement", "erreur"):
        if state in states:
            return state
    return "absent"


def start_loading() -> None:
    """Lance le chargement des modèles en arrière-plan, si MuScriptor est installé."""
    if not SIZES:
        return
    try:
        import muscriptor  # noqa: F401  (seulement pour savoir s'il est installé)
    except ImportError:
        return
    for size in SIZES:
        _status[size] = "chargement"
    threading.Thread(target=_load_all, daemon=True).start()


def _load_all() -> None:
    # Les tailles l'une après l'autre : la première est utilisable plus tôt.
    for size in SIZES:
        try:
            from muscriptor import TranscriptionModel

            t0 = time.perf_counter()
            # Le jeton HF_TOKEN (secret du Space) est lu par huggingface_hub
            # directement dans l'environnement : il n'apparaît pas dans le code.
            model = TranscriptionModel.load_model(size, device="cpu")
            if not _models:
                # Télécharge aussi le petit modèle de beat_this dès maintenant,
                # pour que la première analyse ne l'attende pas.
                from beat_this.inference import Audio2Beats

                Audio2Beats(checkpoint_path="final0", device="cpu", dbn=False)
            _models[size] = model
            _status[size] = "prêt"
            log.warning("MuScriptor %s chargé en %.1f s", size, time.perf_counter() - t0)
        except Exception:  # visible dans les journaux du Space
            _status[size] = "erreur"
            log.exception("Échec du chargement de MuScriptor %s", size)


def transcribe(
    wav_path: Path,
    info: dict,
    progress: Callable[[int, int], None] | None = None,
    size: str | None = None,
) -> dict:
    """Transcrit le fichier WAV préparé avec la taille demandée et renvoie le JSON de la page."""
    size = size or DEFAULT_SIZE
    model = _models.get(size)
    if model is None:
        if _status.get(size) == "chargement":
            raise TranscriptionUnavailable(f"Le modèle {size} se réveille encore. Réessaie dans une minute.")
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
        "model": f"muscriptor-{size}",
        **_rhythm(grid, delay),
        "tracks": [{"instrument": name, "notes": n} for name, n in tracks.items()],
        "timing": timing,
    }
    log.warning(
        "%s, morceau de %.1f s : temps %.1f s, notes %.1f s, %d notes, %d instruments",
        size, info["seconds"], timing["beats_seconds"], timing["notes_seconds"], len(notes), len(tracks),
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
