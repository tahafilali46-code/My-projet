PY ?= python3
export NODE_PATH ?= /opt/node22/lib/node_modules

video: build/mix.wav build/warriors/samurai.png
	$(PY) src/geo.py
	$(PY) src/render.py

assets:
	./tools/fetch_assets.sh
	pip install -q kokoro-onnx soundfile scipy aggdraw numpy pillow

build/voice.wav: script.json src/tts.py
	$(PY) src/tts.py

build/mix.wav: build/voice.wav src/music.py
	$(PY) src/music.py

build/warriors/samurai.png: src/warriors.py
	$(PY) src/warriors.py

stills:
	$(PY) src/render.py --stills 3 7 10 14.6 38.5 45 50 53.5 57

.PHONY: video assets stills
