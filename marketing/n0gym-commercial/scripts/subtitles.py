"""Builds .srt captions for each cut from docs/cues.json + voice durations (text shown with the correct N0GYM spelling)."""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
TEXT = {"v01": "Cada entrenamiento cuenta.", "v02": "Cada repetición deja huella.", "v03": "Organiza tus rutinas.",
        "v04": "Registra tus sesiones.", "v05": "Controla tu progreso.", "v06": "Supera tus marcas.",
        "v07": "Con N0GYM tienes el control\nde tu entrenamiento.", "v08": "Sin cuentas. Sin registros.\nSin conexión necesaria.",
        "v09": "Android, iPhone y navegador.", "v10": "N0GYM.", "v11": "No entrenes a ciegas.\nEntrena con control.",
        "n01": "Año nuevo. Nuevos objetivos.", "n02": "Este año, mide cada sesión.", "n03": "Este año, entrena con control."}
cues = json.loads((ROOT / "docs/cues.json").read_text()); durs = json.loads((ROOT / "assets/voice/durations.json").read_text())
fmt = lambda s: f"{int(s//3600):02}:{int(s%3600//60):02}:{int(s%60):02},{int(round(s%1*1000)):03}"
out = ROOT / "docs/publicacion/subtitulos"; out.mkdir(parents=True, exist_ok=True)
for cut, name in [("main", "anuncio_principal_60s"), ("short", "anuncio_corto_15s"), ("demo", "demo_producto_30s"), ("ny15", "reel_2027_15s"), ("ny30", "reel_2027_30s")]:
    lines = sorted(cues[cut]["voice"], key=lambda v: v[1]); srt = []
    for i, (vid, t) in enumerate(lines):
        end = min(t + durs[vid] + 0.35, lines[i + 1][1] - 0.05 if i + 1 < len(lines) else cues[cut]["duration"])
        srt.append(f"{i+1}\n{fmt(t)} --> {fmt(end)}\n{TEXT[vid]}\n")
    (out / f"{name}.srt").write_text("\n".join(srt), encoding="utf-8")
    if cut == "main": (out / "anuncio_vertical_60s.srt").write_text("\n".join(srt), encoding="utf-8")
print(sorted(p.name for p in out.iterdir()))
