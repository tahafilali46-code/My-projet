# My-projet: script → TikTok video

Turns one script file into a finished vertical video:
**MP4, 1080x1920, 30 fps, 62–75 seconds**, with a voiceover, one-word captions and optional music.

```
python make_video.py scripts/01_slow_blink.json
```

The result is saved as `output/01_slow_blink/final.mp4`.

## 1. Setup (one time)

You need **Python 3.11+** and **ffmpeg**.

```
# macOS:   brew install ffmpeg
# Ubuntu:  sudo apt install ffmpeg
# Windows: winget install ffmpeg

python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env             # then open .env and add your keys
```

Keys you need in `.env`:

| Key | Where to get it |
|---|---|
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | elevenlabs.io (choose a warm, friendly US English voice) |
| `OPENAI_API_KEY` | platform.openai.com (used for Whisper) |
| `REPLICATE_API_TOKEN` | replicate.com (images and video clips) |

`IMAGE_MODEL`, `VIDEO_MODEL` and `USE_VIDEO_MODEL` are already set to sensible defaults.

## 2. Test for free first

```
python make_video.py scripts/01_slow_blink.json --offline
```

`--offline` makes no API calls. It uses silence instead of a voice, placeholder images and estimated word timings.
Use it to check the length, cuts and caption style.

Next, a cheap real run: keep `USE_VIDEO_MODEL=false` in `.env`. You pay for the voice, Whisper and 8 images. The motion is a free Ken Burns zoom/pan.
When you like it, set `USE_VIDEO_MODEL=true` to get AI video clips. Images and voice come from cache, so you don't pay for them twice.

## 3. Make a new video

1. Copy `scripts/01_slow_blink.json` to a new file, e.g. `scripts/02_tail_talk.json`.
2. Change `id`, `voiceover` and `scenes` (8 scenes works well):

```json
{
  "id": "02_tail_talk",
  "voiceover": "Your cat's tail is talking to you...",
  "scenes": [
    "Close-up of Mochi's tail held straight up like a question mark",
    "..."
  ]
}
```

3. Run `python make_video.py scripts/02_tail_talk.json`

Tips:
- About **175–200 words** gives 62–75 seconds. If the voiceover comes out too short or too long, the program stops **before** it pays for any images.
- The character and set descriptions are added to every image prompt, so the pet looks the same in every scene.
- By default they come from `characters.json` (Mochi the cat + Lina). To use another cast, add `"characters": "characters_dog.json"` to the script (Biscuit the dog + Coach Sam, in a backyard). See `scripts/02_stop_pulling.json`.
- A characters file has `PET`, `OWNER`, `SET` and `OWNER_NAME`. Write the owner's name (e.g. **Lina** or **Coach Sam**) in a scene to put the owner in that picture.

## What it does

1. **Voiceover**: ElevenLabs turns `voiceover` into an MP3.
2. **Word timings**: Whisper finds when each word is said.
3. **Images**: Replicate makes one 9:16 image per scene. The prompt is CAT + SET (+ OWNER if the scene mentions Lina) + the scene.
4. **Motion**: an AI 5-second clip per image, or a free Ken Burns zoom/pan when `USE_VIDEO_MODEL=false`.
5. **Timing**: the scenes are spread evenly over the voiceover. Each scene is cut into 2–3 s shots that switch between the full shot and a 1.3x zoom.
6. **Captions**: one word at a time, Montserrat ExtraBold, white with a thick black outline, at 55% of the height, with a quick 85%→100% pop.
7. **Audio**: the voice plays at full volume. If `assets/music.mp3` exists, it plays at −22 dB and fades out at the end.
8. **Export**: `output/<id>/final.mp4` (H.264 + AAC), checked for size, fps and length.

At the end, the program prints the approximate API cost. Cached steps count as $0.

## Cache

Everything is saved in `output/<id>/` (`voiceover.mp3`, `words.json`, `images/`, `clips/`).
Running the program again reuses these files. Only a scene whose text you changed is made again.
To redo something, delete its file.

## Files

```
make_video.py          run this
characters.json        Mochi the cat, Lina, living room
characters_dog.json    Biscuit the dog, Coach Sam, backyard
scripts/*.json         one file per video
pipeline/              the steps (voiceover, transcribe, images, motion, edit, offline)
assets/fonts/          Montserrat ExtraBold (SIL Open Font License)
assets/music.mp3       optional background music (add your own)
```
