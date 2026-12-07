#!/usr/bin/env python3
"""
Mastering pass for the rendered MP4 (video stream copied untouched):
  1. measure integrated loudness (EBU R128)
  2. apply ONE static gain to hit the target (keeps the dynamics: the impact
     and growl stay much louder than the spin)
  3. brick-wall limiter so peaks never clip
usage: python3 scripts/master_audio.py in.mp4 out.mp4 [target_lufs=-13]
"""
import json
import re
import shutil
import subprocess
import sys

src, dst = sys.argv[1], sys.argv[2]
target = float(sys.argv[3]) if len(sys.argv) > 3 else -13.0
ff = ["ffmpeg"] if shutil.which("ffmpeg") else ["npx", "remotion", "ffmpeg"]

p = subprocess.run(ff + ["-hide_banner", "-i", src, "-af", "loudnorm=print_format=json", "-f", "null", "-"],
                   capture_output=True, text=True)
m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p.stderr, re.S)
measured = float(json.loads(m.group(0))["input_i"])
gain = max(-20.0, min(20.0, target - measured))
print(f"loudness {measured:.1f} LUFS -> gain {gain:+.1f} dB (target {target} LUFS)")
af = f"volume={gain:.2f}dB,alimiter=limit=0.75:attack=2:release=80:level=false"
subprocess.run(ff + ["-y", "-loglevel", "error", "-i", src, "-c:v", "copy", "-af", af,
                     "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart", dst], check=True)
print("mastered ->", dst)
