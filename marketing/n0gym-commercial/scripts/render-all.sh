#!/bin/bash
# Renders all silent video masters in parallel (frame-accurate, 30 fps).
cd "$(dirname "$0")/.."
export NODE_PATH=$(npm root -g)
node scripts/render.js main 1920 1080 renders/_main_16x9_silent.mp4 30 > renders/log-main.txt 2>&1 &
node scripts/render.js main 1080 1920 renders/_main_9x16_silent.mp4 30 > renders/log-vert.txt 2>&1 &
node scripts/render.js short 1080 1920 renders/_short_15s_silent.mp4 30 > renders/log-short.txt 2>&1 &
node scripts/render.js demo 1920 1080 renders/_demo_30s_silent.mp4 30 > renders/log-demo.txt 2>&1 &
node scripts/render.js logo 1920 1080 renders/_logo_silent.mp4 30 > renders/log-logo.txt 2>&1 &
wait
