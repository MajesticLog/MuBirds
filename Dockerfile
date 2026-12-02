# Image du Space Hugging Face « MuBirds » (Space de type Docker).
# Hugging Face construit cette image à chaque envoi, puis lance le serveur
# sur le port 7860 (déclaré dans l'en-tête du README : app_port).

# Python 3.12 : MuScriptor demande Python 3.10 ou plus.
FROM python:3.12-slim

# ffmpeg : lit les morceaux envoyés et les coupe à 60 secondes.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face lance le conteneur avec l'utilisateur 1000 : on le crée
# et on lui donne le dossier de l'application.
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    PYTHONUNBUFFERED=1
WORKDIR /home/user/app

# Dépendances d'abord : cette étape est gardée en cache tant que
# requirements.txt ne change pas, ce qui accélère les reconstructions.
COPY --chown=user requirements.txt requirements-model.txt ./
RUN pip install --no-cache-dir --user -r requirements.txt
# PyTorch en version processeur seul (le Space n'a pas de carte graphique) :
# environ 10 fois plus léger que la version par défaut, qui embarque CUDA.
RUN pip install --no-cache-dir --user --index-url https://download.pytorch.org/whl/cpu torch torchaudio
# MuScriptor (et beat_this) : trouve torch déjà installé et ne le remplace pas.
RUN pip install --no-cache-dir --user -r requirements-model.txt

# Seulement ce qui sert au serveur : ni les sources des dessins, ni les tests.
COPY --chown=user server ./server
COPY --chown=user web ./web

EXPOSE 7860
CMD ["uvicorn", "server.app:app", "--host", "0.0.0.0", "--port", "7860"]
