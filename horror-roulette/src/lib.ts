import {interpolate, Easing} from 'remotion';

export const RED = '#ff1a1a';
export const BLUE = '#2b8cff';
export const W = 1080;
export const H = 1920;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** linear map of t from [a,b] to [c,d], clamped */
export const lerp = (t: number, a: number, b: number, c: number, d: number, ease?: (x: number) => number) =>
  interpolate(t, [a, b], [c, d], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
export const ease = {
  out: Easing.out(Easing.cubic),
  in: Easing.in(Easing.cubic),
  inOut: Easing.inOut(Easing.cubic),
  outBack: Easing.out(Easing.back(2)),
  expo: Easing.out(Easing.exp),
};
/** deterministic pseudo random in [0,1) */
export const rand = (i: number, salt = 0) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** smooth pseudo-noise in [-1,1] */
export const noise1 = (t: number, seed = 0) =>
  (Math.sin(t * 1.7 + seed * 3.1) * 0.5 + Math.sin(t * 3.3 + seed * 1.7) * 0.3 + Math.sin(t * 7.9 + seed * 5.3) * 0.2);
/** pulse that rises instantly at `at` and decays */
export const hit = (t: number, at: number, decay = 6) => (t < at ? 0 : Math.exp(-(t - at) * decay));
