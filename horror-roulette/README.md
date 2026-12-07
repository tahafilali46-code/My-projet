# Horror Roulette (Remotion)

A vertical TikTok video (1080×1920, 30 fps, 13 s, MP4 with sound). A cursed slot machine spins, almost stops on the wrong legend, then locks on the winner, which breaks the glass and attacks the camera.

## Requirements
- Node 18 or newer
- Python 3 with `numpy` and `Pillow` (`pip install numpy pillow`)
- ffmpeg is optional. If it isn't installed, the scripts use Remotion's bundled copy.

```bash
npm install
```

## Assets (in `public/`)
| File | What |
|---|---|
| `public/machine.png` *or* `public/machine.mp4` | The slot machine. The **black window is found automatically**. The script also finds the owl's eyes, the candle flames and the red buttons, which get animated glows. |
| `public/creatures/<Name>.png` (or .jpg/.webp) | One image per creature on a black background. **The file name is the creature's name.** |
| `public/creatures/<Name>.mp4` (optional) | A clip of the creature on black. If there is one, it's used when the creature comes alive and in the full-screen ending. |
| `public/sfx/<name>.mp3` (optional) | Replaces a generated sound with the same name: drone, breath, clunk, tick, heartbeat, riser, impact, glass, whoosh, growl, siren, stamp. |

The repo ships with **placeholder art** (`npm run placeholders` made it). Drop your files over it. To remove the placeholder creatures, just delete them.

`npm run prepare-assets` reads the assets and writes `src/generated/assets.json`. It prints the detected window. If a detection is wrong, set it by hand in `machineOverrides` in `src/config.ts`.

## Making a video every day
1. Open `src/config.ts` and change **`winner`** and **`subtitle`**. That's all.
2. Run `npm run preview` to get `out/preview.mp4` (half size, about 1 minute).
3. Run `npm run render` to get `out/final.mp4` (full size, loudness-mastered audio).

Or skip editing the file:
```bash
npx remotion render HorrorRoulette out/raw.mp4 --props='{"winner":"Wendigo","subtitle":"ALGONQUIAN LEGEND · THE HUNGER THAT WALKS"}'
python3 scripts/master_audio.py out/raw.mp4 out/final.mp4
```

Everything else is in `src/config.ts`:
- the creature list: country flag, origin, epithet
- `falseStop`: the creature it almost stops on. Leave it empty to pick one automatically.
- texts and timings
- reel speed and blur
- camera push-in
- look: grain, scanlines, flickers
- per-sound volumes

`npm run studio` opens the live editor.

Text stays out of TikTok's UI zones (top 150 px, bottom 350 px, right 150 px). You can change these in `config.safe`.

> Offline machine, or Remotion can't download Chrome? Set `REMOTION_CHROME=/path/to/chrome`.

## Layout
- `src/config.ts`: every setting
- `src/lib/scene.ts`: timeline maths (reel curve, false stop, ticks, camera, shake, flickers)
- `src/components/`: Machine (glows), Reel (tiles, blur, pointer), Hero (cracks, burst, shards), Titles, Overlays (grain, scanlines, vignette, flashes), Sound
- `scripts/`: asset detection and cut-outs, sound synthesis, placeholders, mastering
