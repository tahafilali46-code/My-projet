/** Blue video background: pure black + ~35 small blue dots drifting very slowly and twinkling. No glows. */
import React, {useMemo} from 'react';
import {AbsoluteFill, random} from 'remotion';
import {BLUE_BG} from '../blueScript';

const wrap = (v: number, span: number) => ((v % span) + span) % span;

export const BlueSky: React.FC<{t: number; light?: number; w?: number; h?: number; seed?: string}> = ({t, light = 1, w = 1920, h = 1080, seed = 'sky'}) => {
  const dots = useMemo(
    () =>
      new Array(BLUE_BG.dots).fill(0).map((_, i) => ({
        x: random(`${seed}x${i}`) * w,
        y: random(`${seed}y${i}`) * h,
        size: BLUE_BG.dotSize[0] + random(`${seed}s${i}`) * (BLUE_BG.dotSize[1] - BLUE_BG.dotSize[0]),
        vx: 3 + random(`${seed}v${i}`) * 6,
        vy: -2 - random(`${seed}u${i}`) * 4,
        tw: 0.15 + random(`${seed}t${i}`) * 0.35,
        ph: random(`${seed}p${i}`) * Math.PI * 2,
        color: BLUE_BG.dotColors[i % BLUE_BG.dotColors.length],
      })),
    [w, h, seed],
  );
  const [o0, o1] = BLUE_BG.opacity;
  return (
    <AbsoluteFill style={{backgroundColor: BLUE_BG.color, width: w, height: h}}>
      {dots.map((d, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: wrap(d.x + d.vx * t, w),
            top: wrap(d.y + d.vy * t, h),
            width: d.size,
            height: d.size,
            borderRadius: '50%',
            background: d.color,
            opacity: (o0 + (o1 - o0) * (0.5 + 0.5 * Math.sin(t * d.tw * Math.PI * 2 + d.ph))) * light,
          }}
        />
      ))}
    </AbsoluteFill>
  );
};
