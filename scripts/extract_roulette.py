"""Cut the user's original roulette video into reusable layers.
Plate geometry (1080x1920): cage pitch 718px, window x 262..885, y 680..1655."""
import sys, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
def frame(n):
    p=f"/tmp/claude-0/s/409437752702/scratchpad/frames/x{n}.png"
    subprocess.run(["ffmpeg","-v","error","-y","-i",SRC,"-vf",f"select=eq(n\\,{n})","-vsync","0","-frames:v","1",p],check=True)
    return Image.open(p).convert("RGB")
plate = frame(195)          # static Wendigo frame (end of the user's spin)
plate.save(f"{OUT}/roulette/plate_original.png")
WX0,WX1,WY0,WY1 = 262,885,680,1655
# windows of the three monsters drawn in the user's art
for name,n in [("wendigo",195),("krampus",48),("mothman",76)]:
    frame(n).crop((WX0,WY0,WX1,WY1)).save(f"{OUT}/monsters/{name}_window.png")
# cage tile: x 237..955 (one pitch), y 340..1715
TX0,TY0,TX1,TY1 = 237,340,955,1715
tile = plate.crop((TX0,TY0,TX1,TY1)).convert("RGBA")
a = np.asarray(tile).copy()
# punch transparent window
a[WY0-TY0:WY1-TY0, WX0-TX0:WX1-TX0, 3] = 0
t = Image.fromarray(a)
d = ImageDraw.Draw(t)
# blank nameplate text (inner plate area) with plate colour
plate_col = tuple(int(v) for v in np.asarray(plate)[470:480, 350:360].reshape(-1,3).mean(0))
d.rectangle((345-TX0, 452-TY0, 855-TX0, 568-TY0), fill=plate_col+(255,))
# paint out green indicator (redrawn live in Remotion)
d.ellipse((283-TX0-32, 510-TY0-32, 283-TX0+32, 510-TY0+32), fill=(22,22,26,255))
# paint out the red selector triangle (drawn live)
d.polygon([(495-TX0,392-TY0),(570-TX0,392-TY0),(532-TX0,445-TY0)], fill=(20,20,24,255))
t.save(f"{OUT}/roulette/cage_tile.png")
# header (static) and footer (static)
plate.crop((0,0,1080,372)).save(f"{OUT}/roulette/header.png")
plate.crop((0,1700,1080,1920)).save(f"{OUT}/roulette/footer.png")
print("plate colour", plate_col)
