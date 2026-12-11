# N0GYM — TAKE CONTROL · Paquete de campaña

**Eslogan:** «NO ENTRENES A CIEGAS. ENTRENA CON CONTROL.»
**Web:** https://n0gym.n0shell.es/

En este paquete están todos los vídeos, imágenes, audios y el proyecto fuente de la campaña.
En ningún plano aparecen personas: solo entornos 3D, dispositivos y pantallas reales de la app.

---

## 📁 Dónde está cada cosa

```
N0GYM_Campaign/
├── LEEME.md                      ← este archivo
├── 01_VIDEOS/
│   ├── 1_Anuncio_principal_60s_16x9.mp4   Anuncio completo · 1920×1080 · 30 fps · YouTube, web, presentaciones
│   ├── 2_Anuncio_vertical_60s_9x16.mp4    Mismo anuncio en vertical · 1080×1920 · Reels, TikTok, Shorts
│   ├── 3_Anuncio_corto_15s_9x16.mp4       Versión rápida de 15 s · 1080×1920 · anuncios de pago, stories
│   ├── 4_Demo_producto_30s_16x9.mp4       Demo con pantallas reales · 1920×1080 · web, tienda, README
│   └── 5_Animacion_logo_6s.mp4            Animación del logo con sonido · 1920×1080 · intros y cierres
├── 02_IMAGENES/
│   ├── miniaturas/
│   │   ├── miniatura_youtube_1920x1080.png
│   │   └── miniatura_youtube_1280x720.jpg   (tamaño recomendado por YouTube)
│   ├── redes_sociales/
│   │   ├── portada_X_twitter_1500x500.png   Cabecera de perfil en X / Twitter
│   │   ├── portada_story_reels_1080x1920.png Portada de Reels / Stories / TikTok
│   │   └── logo_perfil_1080x1080.png         Foto de perfil / publicación cuadrada
│   └── fotogramas_promocionales/
│       └── 01..07_*.png                     Un fotograma por escena del anuncio (1920×1080)
├── 03_AUDIO/
│   ├── mezclas_finales/        Mezcla final (voz + música + efectos) de cada vídeo, .wav 48 kHz
│   ├── musica/                 Música original sola, sin voz (para reutilizar)
│   └── voz_en_off/             Las 11 frases de la locución por separado (v01…v11 .wav)
├── 04_CAPTURAS_APP/
│   ├── movil/                  Capturas reales de la app en móvil (390×844 @3x)
│   ├── escritorio/             Capturas reales de la versión web en ordenador (1440×900 @2x)
│   └── grabacion/              Grabación de pantalla navegando por la app (.webm)
├── 05_PROYECTO_FUENTE/         Todo lo necesario para volver a generar los vídeos
│   ├── components/  scenes/  scripts/  assets/  docs/  package.json
│   └── docs/README.md          Guía técnica (en inglés): herramientas, comandos, estructura
└── 06_DOCUMENTACION/
    ├── guion_y_timeline.md     Guion, voz en off y qué pasa en cada segundo
    ├── asset-manifest.json     Inventario de recursos con origen y licencia
    └── render-config.json      Formatos, códecs, paleta y tipografías
└── 07_PUBLICACION/
    ├── TEXTOS_PUBLICACION.md   ⭐ Títulos, descripciones, hashtags y etiquetas para YouTube,
    │                              Shorts, TikTok e Instagram, más un plan de publicación
    └── subtitulos/             Subtítulos .srt en español de cada vídeo (para subirlos a YouTube / TikTok)
```

> **¿Vas a publicar?** Empieza por `07_PUBLICACION/TEXTOS_PUBLICACION.md`: está todo listo para copiar y pegar.

## ¿Qué vídeo uso para qué?

| Plataforma | Archivo |
|---|---|
| YouTube / web / presentación | `1_Anuncio_principal_60s_16x9.mp4` + `miniatura_youtube_1280x720.jpg` |
| Instagram Reels / TikTok / YouTube Shorts | `2_Anuncio_vertical_60s_9x16.mp4` + `portada_story_reels_1080x1920.png` |
| Anuncios de pago, Stories | `3_Anuncio_corto_15s_9x16.mp4` |
| Página web, README de GitHub, demo a alguien | `4_Demo_producto_30s_16x9.mp4` |
| Intro / cierre de otros vídeos | `5_Animacion_logo_6s.mp4` |

## Especificaciones técnicas

- **Vídeo:** H.264 (yuv420p), 30 fps, buena calidad (CRF 16), preparado para streaming (faststart).
- **Audio:** AAC 320 kbps 48 kHz estéreo, a unos −14 LUFS (estándar de YouTube y redes) y pico de −1 dBFS, sin distorsión. La música baja de volumen cuando habla la voz.
- **Colores:** negro, grafito, plata y el lima de la marca `#c6f432`. **Tipografía:** Inter Display.

## ⚠️ Importante antes de pagar publicidad

- **Voz en off:** está generada con la voz neuronal gratuita de Microsoft (`es-ES-AlvaroNeural`). No está claro que sus condiciones permitan usarla en publicidad comercial. Antes de invertir en anuncios, regenera las 11 frases con un servicio con licencia comercial (Azure AI Speech, que tiene la misma voz, o ElevenLabs de pago). Después pon los archivos en `05_PROYECTO_FUENTE/assets/voice/` con los mismos nombres y vuelve a ejecutar los pasos de audio y montaje (ver `05_PROYECTO_FUENTE/docs/README.md`).
- **Música y efectos:** son originales, sintetizados por código. No hay licencias de terceros.
- **Datos que aparecen en las pantallas:** son de ejemplo (3 rutinas y unas 10 semanas de entrenos ficticios). Se cargaron en el navegador solo para las capturas; **el código de la app no se tocó**.
- **Herramientas de vídeo/imagen con IA (Runway, Sora, Midjourney…):** no se usaron porque no había claves de API disponibles. Todo el 3D está generado por código con Three.js.
- Los móviles y el portátil 3D son genéricos, sin logos de fabricantes. No se dice en ningún sitio que la app esté en la App Store.
