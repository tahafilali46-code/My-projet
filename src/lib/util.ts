import {interpolate, Easing} from 'remotion';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** smooth fade in/out envelope for an absolute-time window */
export const windowOpacity = (t: number, from: number, to: number, fin = 0.3, fout = 0.3) => {
  if (t < from || t > to) return 0;
  const a = fin > 0 ? clamp01((t - from) / fin) : 1;
  const b = fout > 0 ? clamp01((to - t) / fout) : 1;
  return Math.min(a, b);
};

export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export const ease = Easing.bezier(0.45, 0, 0.25, 1);

export const prog = (t: number, from: number, to: number, e = ease) =>
  interpolate(t, [from, to], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});

/** cheap deterministic smooth noise (sum of sines), returns -1..1 */
export const snoise = (t: number, seed = 0) =>
  (Math.sin(t * 1.7 + seed * 12.9) * 0.5 + Math.sin(t * 3.13 + seed * 7.1) * 0.3 + Math.sin(t * 7.37 + seed * 3.3) * 0.2);

/** deterministic hash 0..1 */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** decaying impulse shake: sum of hits [{t, amp}] */
export const hitShake = (t: number, hits: number[], amp = 18, decay = 9) => {
  let x = 0, y = 0;
  for (const h of hits) {
    const d = t - h;
    if (d >= 0 && d < 1.2) {
      const e = Math.exp(-d * decay) * amp;
      x += Math.sin(d * 75) * e; y += Math.cos(d * 61) * e * 0.8;
    }
  }
  return {x, y};
};
