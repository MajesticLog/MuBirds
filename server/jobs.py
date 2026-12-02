"""File d'attente simple : une analyse à la fois, quelques morceaux en attente.

Une analyse sur processeur peut durer plusieurs minutes : trop long pour une
seule requête. Le serveur répond donc tout de suite avec un numéro de travail,
et la page demande régulièrement où il en est (GET /api/jobs/{id}).

Tout est en mémoire : un redémarrage du Space efface la file. Ça suffit pour
une démo avec un seul serveur.
"""

import queue
import shutil
import threading
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

# Nombre de morceaux qui peuvent attendre derrière l'analyse en cours.
MAX_WAITING = 3
# Durée pendant laquelle on garde le résultat d'un travail terminé.
KEEP_FINISHED_SECONDS = 15 * 60


class QueueFull(Exception):
    pass


@dataclass
class Job:
    id: str
    workdir: Path  # dossier temporaire du morceau, supprimé après traitement
    status: str = "waiting"  # waiting | running | done | error
    result: dict | None = None
    error: str | None = None
    options: dict = field(default_factory=dict)  # choix de l'envoi (taille du modèle)
    progress: list[int] | None = None  # [morceaux de 5 s faits, total], pendant l'analyse
    finished_at: float | None = None
    created_at: float = field(default_factory=time.time)


class JobQueue:
    def __init__(self, process: Callable[[Job], dict]):
        # process(job) fait le travail et renvoie le résultat (dict JSON),
        # ou lève une exception dont le message sera montré dans la page.
        self._process = process
        self._jobs: dict[str, Job] = {}
        self._order: list[str] = []  # travaux en attente, dans l'ordre
        self._queue: queue.Queue[Job] = queue.Queue()
        self._lock = threading.Lock()
        threading.Thread(target=self._worker, daemon=True).start()

    def submit(self, workdir: Path, options: dict | None = None) -> Job:
        with self._lock:
            self._forget_old()
            if len(self._order) >= MAX_WAITING:
                raise QueueFull()
            job = Job(id=uuid.uuid4().hex, workdir=workdir, options=options or {})
            self._jobs[job.id] = job
            self._order.append(job.id)
        self._queue.put(job)
        return job

    def get(self, job_id: str) -> Job | None:
        with self._lock:
            return self._jobs.get(job_id)

    def position(self, job: Job) -> int:
        """1 = le prochain à passer. 0 = en cours ou terminé."""
        with self._lock:
            return self._order.index(job.id) + 1 if job.id in self._order else 0

    def _worker(self):
        # Un seul fil de travail : une seule analyse à la fois.
        while True:
            job = self._queue.get()
            with self._lock:
                self._order.remove(job.id)
                job.status = "running"
            try:
                job.result = self._process(job)
                job.status = "done"
            except Exception as exc:  # message lisible pour la page
                job.error = str(exc) or "Erreur pendant l'analyse."
                job.status = "error"
            finally:
                # Le morceau envoyé est supprimé dans tous les cas.
                shutil.rmtree(job.workdir, ignore_errors=True)
                job.finished_at = time.time()

    def _forget_old(self):
        now = time.time()
        for job_id, job in list(self._jobs.items()):
            if job.finished_at and now - job.finished_at > KEEP_FINISHED_SECONDS:
                del self._jobs[job_id]
