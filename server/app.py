"""Serveur MuBirds (FastAPI), tel qu'il tourne dans le Space Hugging Face.

Deux rôles :
1. servir la page (dossier web/ : HTML, CSS, JS, oiseaux, exemples) ;
2. recevoir un morceau, l'analyser et renvoyer le JSON de la page :
   POST /api/transcribe  → numéro de travail
   GET  /api/jobs/{id}   → en attente (position) / en cours / fini (JSON) / erreur
   GET  /api/health      → le serveur répond, et l'état du modèle

Lancement local : python -m uvicorn server.app:app --port 7860
"""

import os
import shutil
import tempfile
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles

from .audio import MAX_SECONDS, prepare_audio
from .jobs import Job, JobQueue, QueueFull
from .transcribe import SIZES, model_status, models_status, start_loading, transcribe

# Taille maximale d'un fichier envoyé.
MAX_BYTES = 10 * 1024 * 1024
# Dossier des fichiers temporaires (modifiable pour les tests).
UPLOAD_DIR = Path(os.environ.get("MUBIRDS_UPLOAD_DIR", tempfile.gettempdir())) / "mubirds"
WEB_DIR = Path(__file__).resolve().parent.parent / "web"

app = FastAPI(title="MuBirds", docs_url=None, redoc_url=None)


def process(job: Job) -> dict:
    """Travail fait dans la file : préparer l'audio puis transcrire."""
    source = job.workdir / "upload"
    wav = job.workdir / "audio.wav"
    info = prepare_audio(source, wav)
    source.unlink(missing_ok=True)  # l'original n'est plus utile

    def progress(done: int, total: int):
        job.progress = [done, total]

    return transcribe(wav, info, progress, job.options.get("model"))


jobs = JobQueue(process)
start_loading()  # le modèle se charge en arrière-plan ; la page est servie tout de suite


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "model": model_status(),
        "models": models_status(),  # état de chaque taille, ex. {"small": "prêt", "medium": "chargement"}
        "max_seconds": MAX_SECONDS,
        "max_bytes": MAX_BYTES,
    }


@app.post("/api/transcribe", status_code=202)
async def submit(file: UploadFile = File(...), rights: str = Form(""), model: str = Form("")):
    if rights != "oui":
        raise HTTPException(400, "Coche la case « je détiens les droits sur ce morceau ».")
    # Taille du modèle : vide = celle par défaut ; sinon une des tailles prévues.
    if model and model not in SIZES:
        raise HTTPException(400, f"Modèle inconnu : {model}.")

    # Le fichier est écrit par morceaux ; on arrête dès que la limite est dépassée.
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    workdir = Path(tempfile.mkdtemp(dir=UPLOAD_DIR))
    size = 0
    try:
        with open(workdir / "upload", "wb") as out:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_BYTES:
                    raise HTTPException(413, "Fichier trop lourd : 10 Mo au maximum.")
                out.write(chunk)
        if size == 0:
            raise HTTPException(400, "Le fichier est vide.")
        job = jobs.submit(workdir, {"model": model} if model else None)
    except QueueFull:
        _remove(workdir)
        raise HTTPException(503, "Le serveur est occupé. Réessaie dans quelques minutes.")
    except Exception:
        _remove(workdir)
        raise
    return {"job": job.id, "status": job.status, "position": jobs.position(job)}


@app.get("/api/jobs/{job_id}")
def job_status(job_id: str):
    job = jobs.get(job_id)
    if job is None:
        raise HTTPException(404, "Travail inconnu ou expiré.")
    body = {"job": job.id, "status": job.status, "position": jobs.position(job)}
    if job.status == "running" and job.progress:
        body["progress"] = job.progress
    if job.status == "done":
        body["result"] = job.result
    if job.status == "error":
        body["error"] = job.error
    return body


def _remove(workdir: Path):
    shutil.rmtree(workdir, ignore_errors=True)


# La page et ses fichiers. Monté en dernier : les routes /api passent avant.
app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="web")
