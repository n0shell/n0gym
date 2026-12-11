#!/bin/bash
# Builds renders/N0GYM_Campaign.zip with the organized delivery package (see docs/LEEME_ZIP.md).
set -e
cd "$(dirname "$0")/.."
R=renders; Z=$R/N0GYM_Campaign; rm -rf $Z $Z.zip
mkdir -p $Z/01_VIDEOS $Z/02_IMAGENES/{miniaturas,redes_sociales,fotogramas_promocionales} $Z/03_AUDIO/{mezclas_finales,musica,voz_en_off} \
         $Z/04_CAPTURAS_APP/{movil,escritorio,grabacion} $Z/05_PROYECTO_FUENTE $Z/06_DOCUMENTACION $Z/07_PUBLICACION
cp docs/LEEME_ZIP.md $Z/LEEME.md
cp $R/N0GYM_TakeControl_Main_60s_16x9_1080p30.mp4            $Z/01_VIDEOS/1_Anuncio_principal_60s_16x9.mp4
cp $R/N0GYM_TakeControl_Vertical_60s_9x16_1080x1920.mp4     $Z/01_VIDEOS/2_Anuncio_vertical_60s_9x16.mp4
cp $R/N0GYM_TakeControl_Short_15s_9x16_1080x1920.mp4        $Z/01_VIDEOS/3_Anuncio_corto_15s_9x16.mp4
cp $R/N0GYM_ProductDemo_30s_16x9_1080p30.mp4                $Z/01_VIDEOS/4_Demo_producto_30s_16x9.mp4
cp $R/N0GYM_LogoAnimation_6s_16x9.mp4                       $Z/01_VIDEOS/5_Animacion_logo_6s.mp4
C=$R/campaign
cp $C/thumbnail_1920x1080.png   $Z/02_IMAGENES/miniaturas/miniatura_youtube_1920x1080.png
cp $C/thumbnail_1280x720.jpg    $Z/02_IMAGENES/miniaturas/miniatura_youtube_1280x720.jpg
cp $C/social_cover_1500x500.png $Z/02_IMAGENES/redes_sociales/portada_X_twitter_1500x500.png
cp $C/story_cover_1080x1920.png $Z/02_IMAGENES/redes_sociales/portada_story_reels_1080x1920.png
cp $C/profile_logo_1080x1080.png $Z/02_IMAGENES/redes_sociales/logo_perfil_1080x1080.png
names=(01_gimnasio_digital 02_revelacion_producto 03_rutinas 04_progreso 05_privacidad 06_tres_plataformas 07_logo_final)
for i in 1 2 3 4 5 6 7; do cp $C/still_0$i.png $Z/02_IMAGENES/fotogramas_promocionales/${names[$((i-1))]}.png; done
for c in main short demo logo; do cp $R/_${c}_mix.wav $Z/03_AUDIO/mezclas_finales/mezcla_${c}.wav; cp assets/music/${c}_music.wav $Z/03_AUDIO/musica/musica_${c}.wav; done
cp assets/voice/*.wav assets/voice/durations.json $Z/03_AUDIO/voz_en_off/
cp assets/screenshots/phone-*.png $Z/04_CAPTURAS_APP/movil/
cp assets/screenshots/desktop-*.png $Z/04_CAPTURAS_APP/escritorio/
cp assets/recordings/*.webm $Z/04_CAPTURAS_APP/grabacion/
cp -r components scenes scripts assets docs package.json package-lock.json .gitignore $Z/05_PROYECTO_FUENTE/
cp docs/guion_y_timeline.md docs/asset-manifest.json docs/render-config.json $Z/06_DOCUMENTACION/
cp docs/publicacion/TEXTOS_PUBLICACION.md $Z/07_PUBLICACION/
cp -r docs/publicacion/subtitulos $Z/07_PUBLICACION/
(cd $R && zip -qr -9 N0GYM_Campaign.zip N0GYM_Campaign)
rm -rf $Z
ls -la $R/N0GYM_Campaign.zip
