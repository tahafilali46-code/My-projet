from kokoro_onnx import Kokoro
import soundfile as sf, sys
k = Kokoro("/home/user/models/kokoro-v1.0.onnx", "/home/user/models/voices-v1.0.bin")
print([v for v in k.get_voices() if v.startswith(('am_','bm_'))])
out = sys.argv[1]
for v in ["am_onyx","am_michael","am_adam","am_fenrir","am_puck","am_echo","am_eric","am_liam","bm_george","bm_lewis","bm_daniel","bm_fable"]:
    try:
        s, sr = k.create("Every night, he leaves meat outside the cabin for the wolves. Just a hungry bear.", voice=v, speed=0.9, lang="en-us")
        sf.write(f"{out}/{v}.wav", s, sr); print(v, len(s)/sr, sr)
    except Exception as e: print(v, e)
