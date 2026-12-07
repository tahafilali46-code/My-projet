#!/usr/bin/env bash
# One-time setup: Node deps, Python deps, and the local models (Kokoro TTS + Real-ESRGAN).
set -euo pipefail
cd "$(dirname "$0")/.."
npm install
pip install kokoro-onnx scipy onnx onnxruntime soundfile numpy pillow
mkdir -p models
dl() { [ -f "models/$1" ] || curl -L --fail -o "models/$1" "$2"; }
dl kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
dl voices-v1.0.bin  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
dl RealESRGAN_x4plus.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth
dl RealESRGAN_x4plus_anime_6B.pth https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth
echo "setup done"
