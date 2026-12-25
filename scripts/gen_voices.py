"""Genera public/audio/vo/*.mp3 desde src/data/narrative.json con Piper y Kokoro (locales, gratis).

  pip install -r scripts/requirements-voices.txt   (ademas necesita ffmpeg en el PATH)
  python scripts/gen_voices.py [--force] [id ...]

Los modelos se descargan una sola vez a .voices-cache/. Los personajes con
engine "web_speech" se omiten: hablan en el navegador.
"""
import json
import subprocess
import sys
import tempfile
import urllib.request
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".voices-cache"
PIPER = "https://huggingface.co/rhasspy/piper-voices/resolve/main"
KOKORO = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"


def fetch(url: str, name: str) -> Path:
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(exist_ok=True)
        print(f"descargando {name}...")
        part = path.with_suffix(path.suffix + ".part")
        urllib.request.urlretrieve(url, part)
        part.replace(path)  # una descarga cortada no queda como modelo valido
    return path


def piper_engine(voice_id: str):
    from piper_tts import PiperVoice, SynthesisConfig

    locale, name, quality = voice_id.split("-")
    base = f"{PIPER}/{locale[:2]}/{locale}/{name}/{quality}/{voice_id}.onnx"
    model = fetch(base, f"{voice_id}.onnx")
    fetch(base + ".json", f"{voice_id}.onnx.json")
    voice = PiperVoice.load(str(model))

    def say(text: str, rate: float, out: str):
        with wave.open(out, "wb") as f:
            voice.synthesize_wav(text, f, syn_config=SynthesisConfig(length_scale=1 / rate))

    return say


def kokoro_engine(voice_id: str):
    import numpy as np
    from kokoro_onnx import Kokoro

    kokoro = Kokoro(
        str(fetch(f"{KOKORO}/kokoro-v1.0.onnx", "kokoro-v1.0.onnx")),
        str(fetch(f"{KOKORO}/voices-v1.0.bin", "voices-v1.0.bin")),
    )

    def say(text: str, rate: float, out: str):
        samples, sr = kokoro.create(text, voice=voice_id, speed=rate, lang="es")
        with wave.open(out, "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(sr)
            f.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())

    return say


ENGINES = {"piper": piper_engine, "kokoro": kokoro_engine}


def main():
    args = sys.argv[1:]
    force = "--force" in args
    only = {a for a in args if not a.startswith("--")}
    data = json.loads((ROOT / "src/data/narrative.json").read_text(encoding="utf-8"))
    engines = {}
    failed = []
    for line in (l for lines in data["dialogues"].values() for l in lines):
        profile = data["characters"][line["speaker"]]["voiceProfile"]
        if not line.get("audioUrl") or (only and line["id"] not in only):
            continue
        out = ROOT / "public" / line["audioUrl"].lstrip("/")
        if out.exists() and not force and not only:
            continue
        key = (profile["engine"], profile["voiceId"])
        try:
            if key not in engines:
                engines[key] = ENGINES[key[0]](key[1])
            out.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory() as tmp:
                wav = f"{tmp}/line.wav"
                engines[key](line["text"], profile["rate"], wav)
                with wave.open(wav) as f:
                    sr = f.getframerate()
                p = profile["pitch"]
                filters = f"asetrate={int(sr * p)},aresample=44100,atempo={1 / p:.4f},loudnorm=I=-17:TP=-1.5"
                subprocess.run(
                    ["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", filters,
                     "-ar", "44100", "-ac", "1", "-b:a", "64k", str(out)],
                    check=True,
                )
            print("ok", out.name)
        except Exception as e:  # el juego usa speechSynthesis para las que falten
            failed.append(line["id"])
            print(f"FALLO {line['id']}: {e}")
    if failed:
        sys.exit(f"{len(failed)} lineas sin audio: {', '.join(failed)}")


if __name__ == "__main__":
    main()
