"""Generate every still for an episode locally with RealVisXL V5 Lightning (SDXL, CPU).

usage: python scripts/gen_images.py episodes/ep01-wendigo/shots.json public/assets
Skips images that already exist, so it can be resumed / re-run for single shots.
"""
import json, os, sys, time, torch
from PIL import Image
from diffusers import StableDiffusionXLPipeline, StableDiffusionXLImg2ImgPipeline, DPMSolverMultistepScheduler

torch.set_num_threads(os.cpu_count())
cfg = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
only = set(sys.argv[3:])
MID = "SG161222/RealVisXL_V5.0_Lightning"
pipe = StableDiffusionXLPipeline.from_pretrained(MID, torch_dtype=torch.bfloat16, variant="fp16", use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True, algorithm_type="sde-dpmsolver++")
i2i = StableDiffusionXLImg2ImgPipeline(**pipe.components)

for shot in cfg["shots"]:
    out = os.path.join(OUT, shot["out"])
    if (only and shot["id"] not in only) or (not only and os.path.exists(out)):
        continue
    os.makedirs(os.path.dirname(out), exist_ok=True)
    style = cfg["styles"][shot.get("style", "story")]
    prompt = shot["prompt"] + ", " + style["suffix"]
    neg = cfg["negative"] + ", " + style.get("negative", "")
    w, h = shot.get("size", style["size"])
    g = torch.Generator().manual_seed(shot.get("seed", 1234))
    t = time.time()
    steps = shot.get("steps", 6)
    if "init" in shot:
        init = Image.open(os.path.join(OUT, shot["init"])).convert("RGB").resize((w, h), Image.LANCZOS)
        img = i2i(prompt, negative_prompt=neg, image=init, strength=shot.get("strength", 0.6),
                  num_inference_steps=max(steps, int(steps / shot.get("strength", 0.6)) + 1),
                  guidance_scale=shot.get("cfg", 1.8), generator=g).images[0]
    else:
        img = pipe(prompt, negative_prompt=neg, num_inference_steps=steps, guidance_scale=shot.get("cfg", 1.8),
                   width=w, height=h, generator=g).images[0]
    img.save(out)
    print(f"{shot['id']:22s} {time.time()-t:6.1f}s -> {out}", flush=True)
print("done")
