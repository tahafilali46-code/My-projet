# Black is your favourite color?

A 16:9 animated psychology explainer (1920x1080, 30 fps, ~66 s) made with **Remotion** (React + TypeScript).
Nori stands under a spotlight on a dark stage. Cards and labels pop in every 2–3 s, and karaoke captions run along the bottom.

## Run it

```
npm install
npm run dev        # opens Remotion Studio to preview and scrub
npm run render     # -> out/black.mp4
npm run stills     # check images at 2, 10, 20, 35, 55, 63 s -> out/still-*.png
```

The first render downloads a headless Chrome. If you already have one, set `REMOTION_BROWSER=/path/to/chrome-headless-shell`.

## Edit the video

**Everything is in `src/script.ts`**:
- `SCENES`: each line's text, start time, speaking time, pose, character x, light level, cuts and glow
- `UI`: the text and timing of every card, pill, counter and ghost
- `MUSIC`: music volume, where it gets softer, stops and comes back

To change a line or a time, edit that file only.

## Blue video ("If blue is your favourite color")

```
npx remotion render Blue out/blue.mp4                   # 1920x1080
npx remotion render BlueVertical out/blue_vertical.mp4  # 1080x1920 TikTok version
node scripts/stills_fast.mjs Blue out/b 5 20 40         # quick check stills (bundles once)
```

- All lines, timings, Nori's actions (`beats`) and on-screen texts are in **`src/blueScript.ts`**.
- Voiceover: put it in `public/voiceover_blue.mp3`, then run `python scripts/prepare_voice.py --blue`.
  It prints where each line starts and writes `public/voiceover_blue.json`; the scenes then follow the voice.
- Gestures available for `beats`: idle, walk, pointLeft, pointRight, presentUp, wave, happyJump, think, shrug,
  handOnHeart, reachOut, hug, handsOnHips, sad, peace (eyes closed), lookUp, turnAway, walkAway; head actions: nod, look.

## Nori puppet rig

`python scripts/build_rig.py` cuts `public/nori/idle.png` into layers in `public/nori/rig/` (head, body, two arms, scarf, eyelids) and writes the pivots to `src/rig.generated.ts`. Check `public/nori/rig/debug.png` after changing the picture.
Gestures per scene are the `pose` / `poses` fields in `src/script.ts` (idle, point, happy, think, sad, shrug, wave, hips); angles and timings are in `RIG_MOTION`.
If `sad.png`, `happy.png` or `think.png` exist in `public/nori/`, run the script again: their faces are used for those gestures while the arms stay rigged.

## Sound effects

All sound events and their volumes are in **`src/sfx.ts`** (`VOL` at the top).
Sounds live in `public/sfx/`. Your own `<name>.mp3` is used first. If it isn't there, the generated `<name>.wav` is used.
To (re)generate the missing ones: `python scripts/make_sfx.py` (needs numpy).
Names: pop, whoosh, ding, click, tick, swoosh_soft, glitch, heartbeat, unlock, sparkle, drop.
No two sounds start less than 3 frames apart. Music (if any) ducks to 8% under effects at volume 0.5 or more.

## Optional files in `public/`

| File | What happens |
|---|---|
| `nori/idle.png`, `point.png`, `happy.png`, `think.png`, `sad.png`, `walk.png` | Used for Nori. A missing pose falls back to `idle.png`. With no PNGs at all, a built-in vector Nori is drawn. |
| `voiceover.mp3` | Used as the audio track. If it is longer than the video, the video gets longer. |
| `voiceover.json` | Word timestamps `[{"word": "Black", "start": 0.12, "end": 0.40}, ...]`, for example from Whisper. If it has the same number of words as the script, scenes and captions follow the real voice. |
| `music.mp3` | Background music at 15%. It gets softer at scene 10, fades to silence at the reveal (56.9 s) and comes back at 61.8 s. |

The PNGs need transparent backgrounds. If yours have a background, run:

```
pip install "rembg[cpu]" pillow
python scripts/prepare_nori.py
```

`point.png` should point to the right; the video mirrors it when Nori points left.
Right now only `idle.png` is provided, so every pose uses it (Nori still walks, jumps, sinks when sad and breathes).
When you add `point.png`, set `mirror: true` on the first scene in `src/script.ts` so Nori points left at the colour fan.

## Files

```
src/script.ts            all text + timing (edit this)
src/Video.tsx            <Composition id="Black" ...> + detection of optional files
src/Main.tsx             puts the layers together, BlurCut, music volume
src/timeline.ts          turns the script into frames (positions, poses, light, zoom)
src/components/          Stage (spotlight, particles), Nori, Captions, Card, Pill, CheckRow, Ghost, icons
src/scenes/Overlays.tsx  what appears in each scene
public/fonts/            Inter (SIL Open Font License)
```
