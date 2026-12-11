"""Generates the Spanish (Spain) voice-over, one clip per line, with Microsoft neural TTS (es-ES-AlvaroNeural)
through edge-tts, then post-processes (deeper EQ, compression) with ffmpeg. Outputs assets/voice/*.wav + durations.json."""
import asyncio, json, subprocess, pathlib, edge_tts
OUT = pathlib.Path(__file__).resolve().parent.parent / "assets" / "voice"
OUT.mkdir(parents=True, exist_ok=True)
LINES = {
    "v01": "Cada entrenamiento cuenta.",
    "v02": "Cada repetición deja huella.",
    "v03": "Organiza tus rutinas.",
    "v04": "Registra tus sesiones.",
    "v05": "Controla tu progreso.",
    "v06": "Supera tus marcas.",
    "v07": "Con n0gym, tienes el control de tu entrenamiento.",
    "v08": "Sin cuentas. Sin registros. Sin conexión necesaria.",
    "v09": "Android, iPhone y navegador.",
    "v10": "n0gym.",
    "v11": "No entrenes a ciegas. Entrena con control.",
    # New Year 2027 reels
    "n01": "Año nuevo. Nuevos objetivos.",
    "n02": "Este año, mide cada sesión.",
    "n03": "Este año, entrena con control.",
}
import sys
ONLY = sys.argv[1:]  # optional: generate only these keys (keeps existing clips untouched)
# "n0gym" is pronounced "nogym" ("no-yim") by spelling it for the synthesizer only; on screen it is always N0GYM.
SPOKEN = {k: v.replace("n0gym", "Nou yim") for k, v in LINES.items()}

async def main():
    p = OUT / 'durations.json'
    durs = json.loads(p.read_text()) if p.exists() else {}
    for k, text in SPOKEN.items():
        if ONLY and k not in ONLY: continue
        mp3 = OUT / f"{k}.mp3"
        await edge_tts.Communicate(text, "es-ES-AlvaroNeural", rate="-10%", pitch="-8Hz").save(str(mp3))
        wav = OUT / f"{k}.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp3), "-af",
            "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
            "highpass=f=70,equalizer=f=120:t=q:w=1:g=3,equalizer=f=3500:t=q:w=1:g=2,acompressor=threshold=-18dB:ratio=3:attack=5:release=80,"
            "aresample=48000", "-ac", "2", str(wav)], check=True)
        d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(wav)]))
        durs[k] = round(d, 3); mp3.unlink()
    (OUT / "durations.json").write_text(json.dumps(durs, indent=1))
    print(durs)
asyncio.run(main())
