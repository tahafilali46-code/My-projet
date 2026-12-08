import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {hash} from '../lib/util';

type Props = {density?: number; wind?: number; seed?: number; opacity?: number; tint?: string};

/** Three depth layers of deterministic snowfall. Near flakes are big, fast and defocused. */
export const SnowParticles: React.FC<Props> = ({density = 1, wind = 1, seed = 1, opacity = 1, tint = '#e8f0ff'}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const flakes = useMemo(() => {
    const out: {x: number; y: number; z: number; ph: number}[] = [];
    const n = Math.round(170 * density);
    for (let i = 0; i < n; i++) out.push({x: hash(i * 3.1 + seed), y: hash(i * 7.7 + seed * 2), z: hash(i * 1.3 + seed * 5), ph: hash(i * 9.1) * 6.28});
    return out;
  }, [density, seed]);
  return (
    <AbsoluteFill style={{opacity, pointerEvents: 'none'}}>
      {flakes.map((f, i) => {
        const z = f.z; // 0 far .. 1 near
        const size = 2 + z * z * 16;
        const speed = 60 + z * 260;
        const yy = ((f.y * (height + 200) + t * speed) % (height + 200)) - 100;
        const sway = Math.sin(t * (0.6 + z) + f.ph) * (10 + z * 30);
        const xx = ((f.x * (width + 300) + t * wind * (25 + z * 120) + sway) % (width + 300)) - 150;
        const blur = z > 0.8 ? (z - 0.8) * 25 : z < 0.25 ? 0.6 : 0;
        return (
          <div key={i} style={{position: 'absolute', left: xx, top: yy, width: size, height: size, borderRadius: '50%',
            background: tint, opacity: 0.35 + z * 0.55, filter: blur ? `blur(${blur}px)` : undefined}} />
        );
      })}
    </AbsoluteFill>
  );
};
