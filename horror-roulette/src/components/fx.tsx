import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {H, W, clamp, noise1, rand} from '../lib';

export const useT = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return f / fps;
};

/** Animated film grain (8 pre-rendered plates cycled per frame). */
export const Grain: React.FC<{opacity?: number}> = ({opacity = 0.09}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{mixBlendMode: 'overlay', opacity, pointerEvents: 'none'}}>
      <Img src={staticFile(`effects/grain_${f % 8}.png`)} style={{width: W, height: H}} />
    </AbsoluteFill>
  );
};

export const Vignette: React.FC<{strength?: number; color?: string}> = ({strength = 0.85, color = '0,0,0'}) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse 75% 60% at 50% 48%, rgba(${color},0) 40%, rgba(${color},${strength}) 100%)`,
      pointerEvents: 'none',
    }}
  />
);

/** Colour grade overlay. */
export const Grade: React.FC<{tint: 'red' | 'blue' | 'cold' | 'none'; amount?: number}> = ({tint, amount = 1}) => {
  if (tint === 'none') return null;
  const c = tint === 'red' ? 'rgba(255,20,10,0.22)' : tint === 'blue' ? 'rgba(30,110,255,0.2)' : 'rgba(70,120,200,0.16)';
  return <AbsoluteFill style={{background: c, mixBlendMode: 'overlay', opacity: amount}} />;
};

/** Drifting volumetric fog, coloured through a mask so any tint works. */
export const Fog: React.FC<{
  y?: number;
  height?: number;
  opacity?: number;
  color?: string;
  speed?: number;
  t?: number;
}> = ({y = 1300, height = 700, opacity = 0.5, color = 'rgb(200,210,230)', speed = 18, t}) => {
  const tt = useT();
  const time = t ?? tt;
  const layer = (img: string, dir: number, off: number, o: number) => {
    const x = (((time * speed * dir + off) % 1080) + 1080) % 1080;
    return (
      <div
        style={{
          position: 'absolute',
          left: -x,
          top: y,
          width: 2160 * 2,
          height,
          background: color,
          opacity: o,
          WebkitMaskImage: `url(${staticFile(img)})`,
          WebkitMaskSize: `2160px ${height}px`,
          WebkitMaskRepeat: 'repeat-x',
        }}
      />
    );
  };
  return (
    <AbsoluteFill style={{opacity, pointerEvents: 'none', overflow: 'hidden'}}>
      {layer('effects/fog_a.png', 1, 0, 0.8)}
      {layer('effects/fog_b.png', -0.6, 400, 0.6)}
    </AbsoluteFill>
  );
};

/** Deterministic snowfall with depth (near flakes are bigger, faster, blurrier). */
export const Snow: React.FC<{count?: number; wind?: number; speed?: number; seed?: number; color?: string; rush?: number}> = ({
  count = 140,
  wind = 40,
  speed = 1,
  seed = 1,
  color = '255,255,255',
  rush = 0,
}) => {
  const t = useT();
  const flakes = [];
  for (let i = 0; i < count; i++) {
    const z = 0.25 + rand(i, seed) * 0.75; // depth 0.25 far .. 1 near
    const size = 2 + z * z * 9;
    const vy = (60 + 140 * z) * speed;
    const x0 = rand(i, seed + 1) * (W + 200) - 100;
    const y0 = rand(i, seed + 2) * (H + 100);
    let y = (y0 + t * vy) % (H + 100) - 50;
    let x = x0 + Math.sin(t * (0.6 + z) + i) * 25 * z + t * wind * z;
    x = ((x % (W + 200)) + W + 200) % (W + 200) - 100;
    if (rush > 0) {
      // flakes streaming outward from the centre (forward motion)
      const cx = x - W / 2;
      const cy = y - H * 0.45;
      const k = 1 + ((t * rush * (0.5 + z) + rand(i, seed + 3)) % 1) * 1.8;
      x = W / 2 + cx * k;
      y = H * 0.45 + cy * k;
    }
    flakes.push(
      <div
        key={i}
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: size,
          height: size,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(${color},${0.55 + 0.4 * z}) 0%, rgba(${color},0) 70%)`,
          filter: z > 0.85 ? 'blur(1.5px)' : undefined,
        }}
      />,
    );
  }
  return <AbsoluteFill style={{pointerEvents: 'none'}}>{flakes}</AbsoluteFill>;
};

/** Controlled screen shake. `amount` in px. */
export const Shake: React.FC<{amount: number; children: React.ReactNode; seed?: number}> = ({amount, children, seed = 0}) => {
  const t = useT();
  const dx = noise1(t * 22, seed) * amount;
  const dy = noise1(t * 25, seed + 4) * amount;
  const r = noise1(t * 18, seed + 9) * amount * 0.02;
  return <AbsoluteFill style={{transform: `translate(${dx}px, ${dy}px) rotate(${r}deg)`}}>{children}</AbsoluteFill>;
};

export const Flash: React.FC<{v: number; color?: string; blend?: React.CSSProperties['mixBlendMode']}> = ({
  v,
  color = '#fff',
  blend,
}) => (v > 0.002 ? <AbsoluteFill style={{background: color, opacity: clamp(v), mixBlendMode: blend}} /> : null);

/** Floating embers / energy motes. */
export const Embers: React.FC<{count?: number; color?: string; seed?: number; rise?: number}> = ({
  count = 40,
  color = '255,60,20',
  seed = 3,
  rise = 80,
}) => {
  const t = useT();
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const z = 0.3 + rand(i, seed) * 0.7;
        const y = (((rand(i, seed + 1) * H - t * rise * z) % H) + H) % H;
        const x = rand(i, seed + 2) * W + Math.sin(t * 0.8 + i) * 30;
        const s = 2 + z * 5;
        const o = 0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i));
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: s,
              height: s,
              borderRadius: '50%',
              background: `rgba(${color},${o})`,
              boxShadow: `0 0 ${s * 3}px rgba(${color},${o})`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Light leaking letterbox-free cinematic fade helper. */
export const Fade: React.FC<{v: number; color?: string}> = ({v, color = '#000'}) =>
  v > 0.002 ? <AbsoluteFill style={{background: color, opacity: clamp(v)}} /> : null;
