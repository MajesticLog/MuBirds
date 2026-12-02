"""Télécharge et prépare les sons des oiseaux.

Source : Versilian Community Sample Library (VCSL), licence CC0 1.0
(https://github.com/sgossner/VCSL). Pour chaque voix, quelques notes
enregistrées ; la page joue les autres en les transposant (Tone.Sampler).

Chaque fichier est coupé à 2,5 s, ramené en mono, avec un fondu de fin, puis
encodé en MP3 (96 kb/s) dans web/sounds/<voix>/<note>.mp3. Un index
web/sounds/voices.json liste les fichiers de chaque voix.

Les fichiers bruts (WAV, ~100 Mo) vont dans .cache/vcsl/, hors du dépôt.
Nécessite ffmpeg. Python seul, sans dépendance.

Usage : python tools/fetch_bird_sounds.py
"""

import json
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "vcsl"
OUT = ROOT / "web" / "sounds"
RAW = "https://raw.githubusercontent.com/sgossner/VCSL/master/"
TREE = "https://api.github.com/repos/sgossner/VCSL/git/trees/master?recursive=1"

# Voix des oiseaux : dossier VCSL, et pour chaque note jouée le fichier source.
# Les noms de notes suivent Tone.js (A#4, C5…).
AERO = "Aerophones/Edge-blown Aerophones/"
IDIO = "Idiophones/Struck Idiophones/"
VOICES = {
    "ocarina": {
        "dir": AERO + "Ocarina, Typical/",
        "notes": {n: f"StdOcarina_SusVib_{n}.wav" for n in ["A3", "C4", "D#4", "F#4", "A4", "C5"]},
        "seconds": 2.5,
    },
    "petite-ocarina": {
        "dir": AERO + "Ocarina, Small/",
        "notes": {n: f"ocarina_{n}_sustain0.wav" for n in ["A#4", "C5", "D5", "E5", "F5", "G5", "G#5", "A5", "A#5", "B5"]},
        "seconds": 2.5,
    },
    "flute-soprano": {
        "dir": AERO + "Baroque Soprano Recorder/",
        "notes": {n: f"SopRecorder_Sus_{n}_rr1_Main.wav" for n in ["C4", "E4", "G#4", "C5", "E5", "G5", "C6"]},
        "seconds": 2.5,
    },
    "flute-alto": {
        "dir": AERO + "Baroque Alto Recorder/",
        "notes": {n: f"AltRecorder_SusVib_{n}_rr1_Main.wav" for n in ["F3", "G#3", "C4", "E4", "G#4", "C5", "E5"]},
        "seconds": 2.5,
    },
    "glockenspiel": {
        "dir": IDIO + "Glockenspiel/",
        "notes": {"G4": "glock_medium_G4_01.wav", "C5": "glock_medium_C5_01.wav", "G5": "glock_medium_G5_01.wav",
                  "C6": "glock_medium_C6_01.wav", "G6": "glock_medium_G6_01.wav", "C7": "glock_medium_C7_01.wav"},
        "seconds": 2.0,
    },
    # Le pic-vert : sons de batterie (pas de hauteur ; le nom sert de clé).
    "pic-vert": {
        "dir": "",
        "notes": {
            "kick": IDIO + "Slit Drum/LogDrumLo_MedM_v2_rr1_Sum.wav",
            "tom": IDIO + "Slit Drum/LogDrumHi_MedM_v2_rr1_Sum.wav",
            "snare": IDIO + "Woodblock/wood_click_f_rr1.wav",
            "hat": IDIO + "Claves/claves_mp.wav",
            "cymbal": AERO + "Ball Whistle/Main_BallWhistle_Short-001.wav",
        },
        "seconds": 1.2,
    },
}


_paths = None


def find(path: str) -> str:
    """Chemin complet d'un fichier VCSL : les fichiers sont rangés dans des
    sous-dossiers (Sustains/…) ; on cherche le nom dans la liste du dépôt,
    sous le dossier de l'instrument donné."""
    global _paths
    if _paths is None:
        listing = CACHE / "tree.json"
        if not listing.exists():
            listing.parent.mkdir(parents=True, exist_ok=True)
            with urllib.request.urlopen(TREE, timeout=120) as response:
                listing.write_bytes(response.read())
        _paths = [t["path"] for t in json.loads(listing.read_text(encoding="utf-8"))["tree"] if t["type"] == "blob"]
    folder, name = path.rsplit("/", 1)
    matches = [p for p in _paths if p.startswith(folder + "/") and p.endswith("/" + name)]
    if len(matches) != 1:
        raise FileNotFoundError(f"{path} : {len(matches)} fichiers trouvés")
    return matches[0]


def fetch(path: str) -> Path:
    path = find(path)
    target = CACHE / path
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        url = RAW + urllib.parse.quote(path)
        print(f"  téléchargement {path}")
        with urllib.request.urlopen(url, timeout=120) as response:
            target.write_bytes(response.read())
    return target


PEAK_DB = -3.0  # niveau de crête visé : toutes les notes au même niveau


def peak_db(filters: str, source: Path) -> float:
    """Niveau de crête (dB) du son après les filtres donnés."""
    out = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(source), "-af", filters + ",volumedetect", "-f", "null", "-"],
                         capture_output=True, text=True, check=True).stderr
    return float(out.split("max_volume:")[1].split("dB")[0])


def convert(source: Path, target: Path, seconds: float):
    """Coupe, met en mono, ajoute un fondu de fin, ramène la crête à PEAK_DB
    et encode en MP3."""
    target.parent.mkdir(parents=True, exist_ok=True)
    fade = min(0.4, seconds / 3)
    # Retire le silence du début (l'attaque tombe juste sur le temps), coupe, fondu.
    filters = (f"aformat=channel_layouts=mono,silenceremove=start_periods=1:start_threshold=-50dB,"
               f"atrim=0:{seconds},afade=t=out:st={seconds - fade}:d={fade}")
    gain = PEAK_DB - peak_db(filters, source)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(source), "-ar", "44100",
         "-af", f"{filters},volume={gain:.2f}dB",
         "-codec:a", "libmp3lame", "-b:a", "96k", str(target)],
        check=True,
    )


def main():
    index = {}
    for voice, spec in VOICES.items():
        print(voice)
        files = {}
        for note, name in spec["notes"].items():
            source = fetch(spec["dir"] + name)
            filename = note.replace("#", "s") + ".mp3"  # « # » est gênant dans une adresse
            convert(source, OUT / voice / filename, spec["seconds"])
            files[note] = filename
        index[voice] = files
    (OUT / "voices.json").write_text(json.dumps(index, indent=2), encoding="utf-8", newline="\n")
    (OUT / "CREDITS.txt").write_text(
        "Sons des oiseaux : extraits de la Versilian Community Sample Library (VCSL),\n"
        "Versilian Studios LLC, licence CC0 1.0 (domaine public).\n"
        "https://github.com/sgossner/VCSL\n"
        "Préparés par tools/fetch_bird_sounds.py (2,5 s au plus, mono, fondu, MP3).\n",
        encoding="utf-8", newline="\n")
    total = sum(f.stat().st_size for f in OUT.rglob("*.mp3"))
    print(f"fini : {sum(len(v) for v in index.values())} fichiers, {total // 1024} Ko")


if __name__ == "__main__":
    main()
