# Horror Roulette — Nightmare vs Savior

A reusable Remotion + React + TypeScript project that turns a roulette asset plus one episode JSON file into a
finished 1080×1920 / 30 fps TikTok horror-survival video with narration, dialogue, a sound design mix and burned-in subtitles.

**Episode 01: Wendigo vs Itachi** → `output/wendigo_vs_itachi.mp4` (+ `output/wendigo_vs_itachi.srt`)

## Pipeline

```
src/episodes/<id>.json      ← the only file you edit per episode (characters, roulette timing, lines, shots, SFX)
        │
        ├── tools/build_assets.py    roulette freeze-frames, character art (card crop + Real-ESRGAN x4),
        │                            cut-outs, grain, fog, wood interior, forest/cabin parallax layers, blood-moon sky
        ├── tools/build_voice.py     Kokoro-82M TTS (local), phrase-by-phrase → assets/audio/voice/*.wav + manifest.json
        ├── tools/build_timeline.py  lays out scenes from real voice durations, synthesises every SFX + score,
        │                            mixes, loudness-normalises (-14 LUFS, -1.5 dBTP) → assets/audio/mix/<id>.wav,
        │                            src/episodes/<id>.timeline.json, output/<id>.srt
        └── remotion render          renders the video from config + timeline
```

```bash
./tools/setup.sh                 # npm deps, python deps, downloads Kokoro + Real-ESRGAN models into models/
npm run assets                   # python3 tools/build_assets.py
npm run voice                    # python3 tools/build_voice.py
npm run timeline                 # python3 tools/build_timeline.py
npm run render                   # → output/wendigo_vs_itachi.mp4
npm run studio                   # live preview / editing in Remotion Studio
node tools/preview.mjs wendigo-vs-itachi 0.5 3.5 20 61   # quick QA stills (seconds) → output/preview/
```

The tools take an optional episode path (`python3 tools/build_voice.py src/episodes/other.json`) or `EPISODE=...`.

## Project layout

```
assets/
  roulette/     roulette.mp4 (supplied asset, unmodified) + extracted freeze frames
  nightmares/   wendigo.png (x4 upscale of the roulette card), wendigo_source.png, wendigo_cut.png (alpha)
  saviors/      itachi.png, itachi_source.png, itachi_cut.png
  backgrounds/  sky, trees_far/mid/near, ground, cabin, interior_door, door, table, blood_sky
  effects/      grain_0..7, fog_a/b
  audio/voice/  one wav per line + manifest.json (exact phrase timings)
  audio/mix/    final episode mix
src/
  components/   Roulette (reusable roulette player), fx (grain, fog, snow, shake, flash, embers),
                shapes (crows, silhouettes, hands, Sharingan/Mangekyo eye, Susanoo, Totsuka blade, clock),
                world (forest parallax, cabin interior, blood-moon world, character art), text (captions, titles)
  scenes/       Scenes.tsx (roulette / reveal / story / result scene types), shots.tsx (31 story shots)
  episodes/     <id>.json config, <id>.timeline.json (generated), index.ts registry
  Episode.tsx   assembles scenes + captions + grain + audio
tools/          python build steps, torch-free Real-ESRGAN runner, preview renderer
output/         final mp4 + srt
```

## Animated characters

- **Wendigo — real-time 3D** (`src/three/Wendigo.tsx`, `src/three/Stage.tsx`). The creature is built entirely in code with three.js: procedural textures, a jointed skeleton, and pose functions for `idle`, `walk`, `run`, `stalk`, `lunge`, `confused`, `roar`, `frozen` and `pierced`. `WendigoScene` draws it on a transparent WebGL canvas over the 2D sets, with a camera and lighting preset for each shot.
- **Itachi — 2.5D puppet rig** (`src/three/ItachiRig.tsx`). The anime artwork is mapped onto a dense mesh that is deformed every frame (Live2D-style): breathing, head tilt and turn, the arm reaching out, cloak and hair moving in the wind, blinking, and Sharingan glow. This keeps his original anime look.
- **Render with one worker (`--concurrency=1`).** With two or more workers, Chromium's software WebGL sometimes outputs tiled or garbled frames where a 3D shot starts. One worker gives clean frames (about 40 minutes for the full episode). To check a finished render, run `python3 tools/detect_glitches.py output/<id>.mp4`. It lists every frame that differs sharply from both of its neighbours while those neighbours match each other.
- QA compositions: `test-3d` (Wendigo from five camera angles) and `test-itachi` (rig poses). Example: `node tools/preview.mjs test-itachi 0.5 1 3 5 7`.
- A new nightmare can reuse `WendigoScene` (swap in a new model component), and a new savior can reuse `ItachiRig` once its landmark constants (neck, head, shoulder, hand, eyes) point at the new artwork.

## Making a new episode

1. Copy `src/episodes/wendigo_vs_itachi.json` to `src/episodes/<new_id>.json` and change `id`.
2. **Roulette** – put the new roulette video in `assets/roulette/` and set `roulette.video`. For each spin
   (`nightmareSpin`, `saviorSpin`) set, per band (`top` / `middle` / `bottom`), either a list of live source
   clips `[[from, to], ...]` (seconds in the source video; jumping across a still stretch hides the cut) or
   `{"freeze": t}` (optionally `"liveFrom"` + `"live"`). `impactAt` = when the reveal hit lands in the scene.
3. **Characters** – `nightmare` / `savior`: `name`, `ability`, `image`. If the art comes from a roulette card,
   give `card.still` (time range where the card is motionless), `card.box` (crop inside the card border) and the
   upscaler model (`RealESRGAN_x4plus.pth` for realistic, `..._anime_6B.pth` for anime) and `build_assets.py`
   extracts + upscales it. Otherwise drop a PNG at `image` yourself. Set `focus` (zoom target, 0..1) and `eyes`.
   `cutout: "luma"` (dark background) or `"ellipse"`.
4. **Script** – edit `scenes[].beats[]`: each beat has `line` (`id`, `speaker`, `text`; `...` = dramatic pause),
   `shot` (a key of `SHOTS` in `src/scenes/shots.tsx`), `pre`/`post` pause. Add custom pronunciations in
   `pronunciation.phonemes` (IPA, espeak style).
5. **Sound** – `scenes[].sfx[]` cues: `id` = any function in `tools/sfx.py`, `at` = seconds (relative to the scene,
   or to `beat` if given) or `"lineEnd+0.3"` / `"end-1.0"`; `dur` = seconds, `"scene"`, `"beats:a-b"`.
   `music` = score level for the scene, `musicDuck` = silence the score on given beats.
6. Register the episode in `src/episodes/index.ts`, then run `assets → voice → timeline → render`
   (render with the composition id = episode id with `_` → `-`).
7. New monsters/saviors usually need new story shots: add a component to `SHOTS` and reference it by name.

## Sources & licensing of generated material

| Element | Source |
|---|---|
| Roulette + Wendigo/Itachi card art | supplied by the user (`assets/roulette/roulette.mp4`) – design untouched |
| Upscaling | Real-ESRGAN weights (BSD-3-Clause, xinntao) run locally through onnxruntime |
| Narration, Itachi, mother voices, whispers | Kokoro-82M (Apache-2.0) local TTS – stock synthetic voices, no voice cloning |
| All SFX + score | synthesised from scratch in `tools/sfx.py` (numpy) |
| Backgrounds, fog, grain, crows, eye, Susanoo, hands | procedurally generated (`tools/build_assets.py`, SVG components) |
| Fonts | Anton, Oswald (SIL OFL, via @fontsource) |

Itachi Uchiha and the other named characters are third-party IP; this project uses them as fan content.
Check the platform's rules and your own risk tolerance before monetising.
