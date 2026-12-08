# NIGHTMARE ROULETTE — reusable horror-episode engine (Remotion)

Episode 01 — **WENDIGO** → `output/NIGHTMARE_ROULETTE_EP01_WENDIGO.mp4` (1080×1920, 60 fps, H.264 CRF 18, AAC 48 kHz, faststart)

## How an episode is built

```
episodes/<id>/script.json    voice lines (speaker, text, pause, fx)   ← the only text you write
episodes/<id>/episode.json   fps, size, roulette order/target, pacing
episodes/<id>/shots.json     image prompts (local SDXL) per shot
src/episodes/<id>/config.ts  monsters, labels, shot camera moves, ending text
```

`scripts/render.sh episodes/<id> <OUTPUT_NAME>` runs the full pipeline:

| step | script | output |
|---|---|---|
| voices (local Kokoro TTS) + FX + word timestamps (faster-whisper) | `gen_voice.py` | `public/assets/audio/voice/*.wav`, `voice_manifest.json` |
| procedural SFX library | `gen_sfx.py` | `public/assets/audio/sfx/*.wav` |
| textures (fog, grain, frost) | `gen_textures.py` | `public/assets/fx/` |
| stills (RealVisXL V5 Lightning, CPU) | `gen_images.py` | `public/assets/scenes`, `monsters/*_art.png` |
| img2img init images (consistency with the roulette art) | `prep_inits.py` | `public/assets/inits/` |
| ×2 Real-ESRGAN upscale, depth parallax layers, cage windows | `post_images.py` | `*_fg.png`, `monsters/*_window.png` |
| timeline from the **real** voice durations | `build_timeline.py` | `src/episodes/<id>/timeline.json` |
| original score + mix + ducking + EBU R128 (−14 LUFS, −1.5 dBTP) | `mix_audio.py` | `public/assets/audio/master.wav` |
| Remotion render + faststart remux + ffprobe | `render.sh` | `output/*.mp4` |

`SKIP_ASSETS=1 scripts/render.sh …` re-renders without regenerating assets.
`node scripts/preview_stills.mjs <dir> <seconds…>` renders preview stills.
`npm run studio` opens Remotion Studio.

## Reusable components (`src/components`)
`NightmareRoulette`, `MonsterCage`, `MonsterSelection`, `LocationIntro`, `CinematicScene`,
`SnowParticles`, `AtmosphericFog`, `AnimatedSubtitles`, `AudioTimeline`, `HorrorTransitions`,
`InteractiveEnding`, `FilmLook`, `Fonts`.

The roulette uses layers cut from the original NIGHTMARE ROULETTE video
(`public/assets/roulette/original_roulette_source.mp4`): header, footer, cage tile and the
Wendigo/Krampus/Mothman artwork. The other five monsters are generated and composited into
the same cage style.

## New episode
1. Copy `episodes/ep01-wendigo` and `src/episodes/ep01-wendigo` to the new id. Edit the script, the prompts and the target monster.
2. Register the composition in `src/Root.tsx`.
3. Run `scripts/render.sh episodes/<new-id> NIGHTMARE_ROULETTE_EP02_<NAME>`.

Python deps: a venv with `torch diffusers transformers accelerate kokoro-onnx faster-whisper spandrel opencv-python-headless soundfile scipy`.
Model files: `/home/user/models` (Kokoro ONNX, RealESRGAN_x2plus) plus the HuggingFace cache.
