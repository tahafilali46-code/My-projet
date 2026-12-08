#!/usr/bin/env bash
# Full NIGHTMARE ROULETTE episode build. Usage: scripts/render.sh episodes/ep01-wendigo NIGHTMARE_ROULETTE_EP01_WENDIGO
set -euo pipefail
EP=${1:-episodes/ep01-wendigo}
NAME=${2:-NIGHTMARE_ROULETTE_EP01_WENDIGO}
PY=${PY:-/home/user/venv/bin/python}
ID=$(basename "$EP")
mkdir -p output
if [ "${SKIP_ASSETS:-0}" != "1" ]; then
  $PY scripts/gen_voice.py "$EP/script.json" public/assets/audio/voice
  $PY scripts/gen_sfx.py public/assets/audio/sfx
  $PY scripts/gen_textures.py public/assets/fx
  $PY scripts/gen_images.py "$EP/shots.json" public/assets
  $PY scripts/post_images.py public/assets
fi
$PY scripts/build_timeline.py "$EP"
$PY scripts/mix_audio.py "src/episodes/$ID/timeline.json" public/assets/audio
npx remotion render src/index.ts Episode output/_render.mp4 \
  --codec=h264 --crf=18 --pixel-format=yuv420p --audio-codec=aac --audio-bitrate=320k \
  --x264-preset=slow --concurrency=4 --timeout=120000
# fast-start + exact 48 kHz AAC, verify
ffmpeg -v error -y -i output/_render.mp4 -map 0:v:0 -map 0:a:0 -c:v copy -c:a aac -b:a 320k -ar 48000 -movflags +faststart "output/$NAME.mp4"
rm -f output/_render.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels:format=duration,size,bit_rate -of default=nw=1 "output/$NAME.mp4"
