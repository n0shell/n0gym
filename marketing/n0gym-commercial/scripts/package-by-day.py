"""Builds renders/N0GYM_Plan_por_dias.zip: one folder per publishing day with the exact files + that day's copy text."""
import re, shutil, pathlib, subprocess
ROOT = pathlib.Path(__file__).resolve().parent.parent
R = ROOT / "renders"; OUT = R / "N0GYM_Plan_por_dias"; shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir()
plan = (ROOT / "docs/publicacion/PLAN_PUBLICACION_n0shell.txt").read_text()
blocks = re.split(r"\n#{60,}\n", plan)
sections = {}
for i in range(1, len(blocks) - 1, 2): sections[blocks[i].strip()] = blocks[i + 1].strip()
V = {"main": R / "N0GYM_TakeControl_Main_60s_16x9_1080p30.mp4", "vert": R / "N0GYM_TakeControl_Vertical_60s_9x16_1080x1920.mp4",
     "short": R / "N0GYM_TakeControl_Short_15s_9x16_1080x1920.mp4", "demo": R / "N0GYM_ProductDemo_30s_16x9_1080p30.mp4",
     "ny15": R / "N0GYM_Reel2027_15s_9x16_1080x1920.mp4", "ny30": R / "N0GYM_Reel2027_30s_9x16_1080x1920.mp4"}
SUB = ROOT / "docs/publicacion/subtitulos"; C = R / "campaign"
DAYS = [
  ("01_HOY_viernes_11_dic", "HOY · VIERNES 11 DE DICIEMBRE",
     {"YOUTUBE_anuncio_principal.mp4": V["main"], "YOUTUBE_miniatura.jpg": C / "thumbnail_1280x720.jpg", "YOUTUBE_subtitulos.srt": SUB / "anuncio_principal_60s.srt",
      "STORY_instagram.mp4": V["short"], "FOTO_PERFIL_y_portada_destacada.png": C / "profile_logo_1080x1080.png"}),
  ("01b_HOY_EXTRA_si_cancelas_un_reel", None, {"REEL_instagram_y_TIKTOK.mp4": V["vert"], "subtitulos_opcional.srt": SUB / "anuncio_vertical_60s.srt"}),
  ("02_lunes_14_dic", "LUNES 14 DE DICIEMBRE",
     {"YOUTUBE_demo.mp4": V["demo"], "YOUTUBE_subtitulos.srt": SUB / "demo_producto_30s.srt", "YOUTUBE_miniatura.png": C / "still_03.png"}),
  ("03_martes_15_y_sabado_19_dic", "DEL 12 AL 25 DE DICIEMBRE · solo Stories (2 recordatorios)",
     {"STORY_instagram.mp4": V["short"], "STORY_22_dic_adelanto.png": C / "still_07.png"}),
  ("04_sabado_26_dic", "SÁBADO 26 DE DICIEMBRE · arranca la campaña de Año Nuevo",
     {"REEL_instagram_TIKTOK_SHORTS.mp4": V["ny15"], "SHORTS_subtitulos.srt": SUB / "reel_2027_15s.srt"}),
  ("05_lunes_28_dic", "LUNES 28 DE DICIEMBRE", {"STORY_instagram.mp4": V["ny15"]}),
  ("06_viernes_1_ene_DIA_FUERTE", "VIERNES 1 DE ENERO · DÍA FUERTE (propósitos de Año Nuevo)",
     {"REEL_instagram_TIKTOK_SHORTS.mp4": V["ny30"], "SHORTS_subtitulos.srt": SUB / "reel_2027_30s.srt"}),
  ("07_domingo_3_ene", "DOMINGO 3 DE ENERO",
     {"REEL_instagram_y_SHORTS.mp4": V["vert"], "SHORTS_subtitulos.srt": SUB / "anuncio_vertical_60s.srt"}),
  ("08_martes_5_ene", "MARTES 5 DE ENERO", {"TIKTOK_y_STORY.mp4": V["short"]}),
]
for folder, key, files in DAYS:
    d = OUT / folder; d.mkdir()
    for name, src in files.items(): shutil.copy(src, d / name)
    if key: txt = sections[key]
    else:
        txt = (sections["DOMINGO 3 DE ENERO"].replace("INSTAGRAM REEL + YOUTUBE SHORTS", "INSTAGRAM REEL + TIKTOK (en el hueco del Reel que canceles hoy)")
               + "\n\nTIKTOK (texto):\n---------------------------------------------------------------------\n"
               "No entrenes a ciegas. Entrena con control ⚡\nRutinas, historial, récords y 1RM… y tus datos se quedan en tu móvil 🔒\n"
               "Android, iPhone y web 🔗 Link en mi perfil\n\n#gym #gymtok #gimnasio #fitness #entrenamiento #appgym #n0gym #fyp\n"
               "---------------------------------------------------------------------\n\n"
               "OJO: si subes esto hoy a Instagram, el 3 de enero NO lo repitas en Instagram:\n"
               "ese día súbelo solo a YouTube Shorts.")
    # point every file reference at the renamed file inside this folder
    ORIG = {V["main"]: "01_VIDEOS/1_Anuncio_principal_60s_16x9.mp4", V["vert"]: "01_VIDEOS/2_Anuncio_vertical_60s_9x16.mp4",
            V["short"]: "01_VIDEOS/3_Anuncio_corto_15s_9x16.mp4", V["demo"]: "01_VIDEOS/4_Demo_producto_30s_16x9.mp4",
            V["ny15"]: "N0GYM_Reel2027_15s_9x16_1080x1920.mp4", V["ny30"]: "N0GYM_Reel2027_30s_9x16_1080x1920.mp4",
            C / "thumbnail_1280x720.jpg": "02_IMAGENES/miniaturas/miniatura_youtube_1280x720.jpg",
            C / "profile_logo_1080x1080.png": "02_IMAGENES/redes_sociales/logo_perfil_1080x1080.png",
            C / "still_03.png": "02_IMAGENES/fotogramas_promocionales/03_rutinas.png",
            C / "still_07.png": "02_IMAGENES/fotogramas_promocionales/07_logo_final.png"}
    for name, src in files.items():
        if src.suffix == ".srt":
            txt = txt.replace("07_PUBLICACION/subtitulos/" + src.name, name).replace(src.name, name)
        elif src in ORIG:
            txt = txt.replace(ORIG[src], name)
    txt = txt.replace("(o deja que YouTube elija un fotograma)", "")
    files_list = "\n".join(f"  - {n}" for n in files)
    txt = f"ARCHIVOS DE ESTA CARPETA:\n{files_list}\n\n" + txt
    (d / "TEXTO.txt").write_text(f"{folder.replace('_', ' ').upper()}\n{'=' * 60}\nLos archivos de esta carpeta ya tienen el nombre de dónde subirlos.\n\n{txt}\n", encoding="utf-8")
(OUT / "LEEME.txt").write_text("""N0GYM · PLAN DE PUBLICACIÓN POR DÍAS (@n0shell)
============================================================
Una carpeta por día, en orden. Dentro de cada una:
  - los archivos de ese día, con nombres como REEL_instagram_TIKTOK_SHORTS.mp4
    (el nombre dice dónde subirlo),
  - TEXTO.txt con el título, la descripción y los hashtags para copiar y pegar
    (lo que hay entre las líneas -----).

01b_HOY_EXTRA_si_cancelas_un_reel -> solo si hoy liberas un hueco en tu
programación: el anuncio vertical de 60 s para Reels y TikTok.

ANTES DE NADA (hoy): cambia la BIO en Instagram, TikTok y YouTube
(el texto está en 01_HOY_viernes_11_dic/TEXTO.txt, punto [1]).

PLAN_COMPLETO.txt = todo el plan en un solo archivo.

AVISO: puedes publicar así sin problema. Si algún día PAGAS publicidad para
promocionar estos vídeos, antes cambia la voz por una con licencia comercial.
""", encoding="utf-8")
shutil.copy(ROOT / "docs/publicacion/PLAN_PUBLICACION_n0shell.txt", OUT / "PLAN_COMPLETO.txt")
z = R / "N0GYM_Plan_por_dias.zip"; z.unlink(missing_ok=True)
subprocess.run(["zip", "-qr", "-1", z.name, OUT.name], cwd=R, check=True); shutil.rmtree(OUT)
print(z, z.stat().st_size // 1_000_000, "MB")
