#!/bin/bash
# Muxes silent masters with their mixes and exports the campaign stills. Run after render-all.sh and audio.py.
set -e
cd "$(dirname "$0")/.."
export NODE_PATH=$(npm root -g)
R=renders
mux() { # silent video, mix wav, output
  ffmpeg -y -loglevel error -i "$1" -i "$2" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart "$3"
  echo "→ $3"
}
mux $R/_main_16x9_silent.mp4 $R/_main_mix.wav  $R/N0GYM_TakeControl_Main_60s_16x9_1080p30.mp4
mux $R/_main_9x16_silent.mp4 $R/_main_mix.wav  $R/N0GYM_TakeControl_Vertical_60s_9x16_1080x1920.mp4
mux $R/_short_15s_silent.mp4 $R/_short_mix.wav $R/N0GYM_TakeControl_Short_15s_9x16_1080x1920.mp4
mux $R/_demo_30s_silent.mp4  $R/_demo_mix.wav  $R/N0GYM_ProductDemo_30s_16x9_1080p30.mp4
mux $R/_logo_silent.mp4      $R/_logo_mix.wav  $R/N0GYM_LogoAnimation_6s_16x9.mp4

# ---- campaign stills
C=$R/campaign; mkdir -p $C
node scripts/render.js thumb 1920 1080 stills --times=2 >/dev/null
node scripts/render.js thumb 1080 1920 stills --times=2 >/dev/null
node scripts/render.js cover 1500 500 stills --times=6 >/dev/null
node scripts/render.js main 1920 1080 stills --times=4.5,10,19.5,27.5,36.5,46.5,57 >/dev/null
node scripts/render.js logo 1080 1080 stills --times=5 >/dev/null
S=$R/stills
cp $S/thumb-1920x1080-2.00.png $C/thumbnail_1920x1080.png
ffmpeg -y -loglevel error -i $S/thumb-1920x1080-2.00.png -vf scale=1280:720:flags=lanczos -q:v 2 $C/thumbnail_1280x720.jpg
cp $S/thumb-1080x1920-2.00.png $C/story_cover_1080x1920.png
cp $S/cover-1500x500-6.00.png $C/social_cover_1500x500.png
cp $S/logo-1080x1080-5.00.png $C/profile_logo_1080x1080.png
i=1; for t in 4.50 10.00 19.50 27.50 36.50 46.50 57.00; do cp $S/main-1920x1080-$t.png $C/still_0${i}.png; i=$((i+1)); done
echo done
