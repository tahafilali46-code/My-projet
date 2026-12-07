#!/usr/bin/env python3
"""Flag isolated glitch frames in a rendered video. usage: detect_glitches.py video.mp4"""
import subprocess, numpy as np, sys
w,h=54,96
raw=subprocess.run(['ffmpeg','-loglevel','error','-i',sys.argv[1],'-vf',f'scale={w}:{h}','-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
f=np.frombuffer(raw,np.uint8).reshape(-1,h,w).astype(np.float32)
n=len(f); bad=[]
for i in range(1,n-1):
    a=np.abs(f[i]-f[i-1]).mean(); b=np.abs(f[i]-f[i+1]).mean(); c=np.abs(f[i-1]-f[i+1]).mean()
    if min(a,b)>8 and min(a,b)>3*c+4: bad.append((i,round(float(min(a,b)),1),round(float(c),1)))
print(n,len(bad)); print(bad)
