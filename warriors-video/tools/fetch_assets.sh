#!/usr/bin/env bash
# Downloads every third-party asset the pipeline needs into ./cache (git-ignored).
# Sources (all free to use):
#   - NASA Blue Marble (public domain), 16k mirror on GitHub LFS
#   - Natural Earth 1:50m countries (public domain)
#   - Google Fonts: Anton, Montserrat (SIL OFL)
#   - Kokoro-82M TTS (Apache-2.0) weights + voices, via npm mirrors
#   - Twemoji (CC-BY 4.0) for the 👇 emoji
set -euo pipefail
cd "$(dirname "$0")/.."
C=cache
dl() { [ -s "$2" ] || curl -fsSL --retry 3 -m 600 -o "$2" "$1"; echo "ok $2"; }
dl "https://media.githubusercontent.com/media/SideQuestVR/SideQuest.Banter.SmallSpaces/HEAD/Assets/_CONTENT/Test/world.topo.bathy.200412.3x21600x10800.jpg" $C/geo/bluemarble.jpg
dl "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson" $C/geo/countries.geojson
dl "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_map_units.geojson" $C/geo/map_units.geojson
dl "https://raw.githubusercontent.com/google/fonts/main/ofl/anton/Anton-Regular.ttf" $C/fonts/Anton-Regular.ttf
dl "https://raw.githubusercontent.com/google/fonts/main/ofl/montserrat/Montserrat%5Bwght%5D.ttf" $C/fonts/Montserrat.ttf
if [ ! -s $C/tts/kokoro-q8.onnx ] || [ ! -s $C/tts/voices.bin ]; then
  ( cd $C/npm && npm pack --silent kokoro-q8-shards@1.0.0 kokoro-local-runtime@0.1.0 @twemoji/svg >/dev/null \
    && for t in *.tgz; do mkdir -p "${t%.tgz}" && tar xzf "$t" -C "${t%.tgz}"; done )
  cat $C/npm/kokoro-q8-shards-1.0.0/package/kokoro-q8.part{0..5}.bin > $C/tts/kokoro-q8.onnx
  python3 - <<'PY'
import numpy as np, glob, os
vs = {os.path.basename(f)[:-4]: np.fromfile(f, dtype=np.float32).reshape(-1, 1, 256)
      for f in glob.glob('cache/npm/kokoro-local-runtime-0.1.0/package/voices/*.bin')}
with open('cache/tts/voices.bin', 'wb') as fh: np.savez(fh, **vs)
PY
fi
echo "fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478  $C/tts/kokoro-q8.onnx" | sha256sum -c -
