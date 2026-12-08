import time, torch, sys
from diffusers import StableDiffusionXLPipeline, DPMSolverMultistepScheduler
torch.set_num_threads(4)
mid = sys.argv[1]
t=time.time()
try:
    pipe = StableDiffusionXLPipeline.from_pretrained(mid, torch_dtype=torch.bfloat16, variant="fp16", use_safetensors=True)
except Exception as e:
    print("no fp16 variant", e); pipe = StableDiffusionXLPipeline.from_pretrained(mid, torch_dtype=torch.bfloat16, use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True, algorithm_type="sde-dpmsolver++")
print("load", time.time()-t, flush=True)
t=time.time()
img = pipe("cinematic photo, isolated wooden log cabin in a vast snowy pine forest at night, dark blue moonlight, warm window light, heavy snow, volumetric fog, horror atmosphere, hyper realistic, 35mm film",
           negative_prompt="cartoon, anime, text, watermark", num_inference_steps=5, guidance_scale=1.5, width=768, height=1344, generator=torch.Generator().manual_seed(1)).images[0]
print("gen", time.time()-t, flush=True)
img.save(sys.argv[2])
