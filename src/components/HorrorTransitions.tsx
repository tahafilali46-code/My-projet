import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp01, hash} from '../lib/util';

/** Hard black frames (intentional cuts). */
export const BlackCut: React.FC<{spans: [number, number][]}> = ({spans}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  return spans.some(([a, b]) => t >= a && t < b) ? <AbsoluteFill style={{background: '#000'}} /> : null;
};

/** Short exposure flash + chromatic split + slice glitch at the given times. */
export const FlashGlitch: React.FC<{times: number[]; color?: string; dur?: number}> = ({times, color = '255,255,255', dur = 0.35}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const hit = times.find((h) => t >= h - 0.05 && t < h + dur);
  if (hit === undefined) return null;
  const d = t - hit;
  const a = d < 0 ? clamp01(1 + d / 0.05) : Math.exp(-d * 11);
  const slices = [0, 1, 2, 3, 4].map((i) => ({y: hash(frame * 3 + i) * 1920, h: 20 + hash(frame + i * 7) * 120, x: (hash(frame * 5 + i) - 0.5) * 120 * a}));
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: `rgba(${color},${0.85 * a})`, mixBlendMode: 'screen'}} />
      {slices.map((s, i) => (
        <div key={i} style={{position: 'absolute', left: s.x, top: s.y, width: 1080, height: s.h, background: i % 2 ? `rgba(255,0,30,${0.35 * a})` : `rgba(60,120,255,${0.25 * a})`, mixBlendMode: 'screen'}} />
      ))}
    </AbsoluteFill>
  );
};

/** Dip to black around a time (soft transition). */
export const DipToBlack: React.FC<{at: number[]; half?: number}> = ({at, half = 0.25}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  let o = 0;
  for (const a of at) o = Math.max(o, 1 - clamp01(Math.abs(t - a) / half));
  return o > 0 ? <AbsoluteFill style={{background: `rgba(0,0,0,${o})`}} /> : null;
};
