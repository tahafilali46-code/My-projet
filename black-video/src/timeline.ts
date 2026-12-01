/** Turns script.ts into frame numbers: scene ranges, word timings, character state, light. */
import {Easing, interpolate, random} from 'remotion';
import {CAMERA, FPS, HEIGHT, LAYOUT, Pose, SCENES, Scene, SceneId, UI, WIDTH} from './script';

export type TimedWord = {text: string; from: number; to: number};
export type TimedScene = Scene & {from: number; to: number; words: TimedWord[]};
export type VoiceWord = {word: string; start: number; end: number};

export type Timeline = {
  scenes: TimedScene[];
  byId: Record<SceneId, TimedScene>;
  total: number;
  cuts: number[];
};

const sec = (s: number) => Math.round(s * FPS);

export const splitWords = (line: string) => line.split(/\s+/).filter(Boolean);

/** Spread words over `speak` seconds; longer words and "..." pauses get more time. */
const evenWords = (line: string, from: number, speak: number): TimedWord[] => {
  const words = splitWords(line);
  const weights = words.map((w) => w.length + 2 + (/(\.\.\.|[.?!,])$/.test(w) ? 3 : 0));
  const sum = weights.reduce((a, b) => a + b, 0);
  let t = from;
  return words.map((text, i) => {
    const d = (weights[i] / sum) * speak * FPS;
    const w = {text, from: Math.round(t), to: Math.round(t + d)};
    t += d;
    return w;
  });
};

/**
 * Build the timeline. If `voice` (word timestamps from a voiceover) has the same
 * number of words as the script, scenes start where their first word is spoken.
 */
export const buildTimeline = (total: number, voice: VoiceWord[] | null): Timeline => {
  const counts = SCENES.map((s) => splitWords(s.line).length);
  const useVoice = !!voice && voice.length === counts.reduce((a, b) => a + b, 0);

  let k = 0;
  const starts: number[] = [];
  const wordsPer: TimedWord[][] = [];
  SCENES.forEach((s, i) => {
    if (useVoice) {
      const vw = voice!.slice(k, k + counts[i]);
      k += counts[i];
      starts.push(i === 0 ? 0 : Math.max(sec(vw[0].start - 0.15), (starts[i - 1] ?? 0) + 15));
      wordsPer.push(splitWords(s.line).map((text, j) => ({text, from: sec(vw[j].start), to: sec(vw[j].end)})));
    } else {
      starts.push(sec(s.start));
      wordsPer.push(evenWords(s.line, sec(s.start) + 3, s.speak));
    }
  });

  const scenes: TimedScene[] = SCENES.map((s, i) => ({
    ...s,
    from: starts[i],
    to: i + 1 < SCENES.length ? starts[i + 1] : total,
    words: wordsPer[i],
  }));
  const byId = Object.fromEntries(scenes.map((s) => [s.id, s])) as Record<SceneId, TimedScene>;
  return {scenes, byId, total, cuts: scenes.filter((s) => s.cut).map((s) => s.from)};
};

export const sceneIndexAt = (tl: Timeline, frame: number) => {
  let idx = 0;
  tl.scenes.forEach((s, i) => {
    if (frame >= s.from) idx = i;
  });
  return idx;
};

// ---------- character ----------

type Move = {from: number; to: number; x0: number; x1: number};

/** Where the character walks: the entrance plus any x change that is not a cut. */
const moves = (tl: Timeline): Move[] => {
  const out: Move[] = [];
  tl.scenes.forEach((s, i) => {
    if (i > 0 && !s.cut && tl.scenes[i - 1].x !== s.x) {
      out.push({from: s.from, to: s.from + LAYOUT.moveFrames, x0: tl.scenes[i - 1].x, x1: s.x});
    }
  });
  return out;
};

export type PoseSeg = {from: number; pose: Pose; mirror: boolean};

export const poseSegments = (tl: Timeline): PoseSeg[] => {
  const segs: PoseSeg[] = [];
  const ms = moves(tl);
  tl.scenes.forEach((s) => {
    const m = ms.find((mv) => mv.from === s.from);
    if (m) {
      segs.push({from: m.from, pose: 'walk', mirror: m.x1 < m.x0});
      segs.push({from: m.to, pose: s.pose, mirror: !!s.mirror});
    } else {
      segs.push({from: s.from, pose: s.pose, mirror: !!s.mirror});
    }
    for (const p of s.poses ?? []) {
      const base = p.atWord !== undefined ? wordFrame(s, p.atWord) : s.from + sec(p.at ?? 0);
      segs.push({from: base + sec(p.offset ?? 0), pose: p.pose, mirror: !!p.mirror});
    }
  });
  segs.sort((a, b) => a.from - b.from);
  // merge identical neighbours so nothing re-animates without a real change
  return segs.filter((seg, i) => i === 0 || seg.pose !== segs[i - 1].pose || seg.mirror !== segs[i - 1].mirror);
};

export const characterX = (tl: Timeline, frame: number): number => {
  const ms = moves(tl);
  const active = ms.find((m) => frame >= m.from && frame < m.to);
  if (active) {
    return interpolate(frame, [active.from, active.to], [active.x0, active.x1], {
      easing: Easing.inOut(Easing.cubic),
    });
  }
  return tl.scenes[sceneIndexAt(tl, frame)].x;
};

/** Smoothed x for the spotlight (it trails the character slightly). */
export const spotX = (tl: Timeline, frame: number): number => {
  let sum = 0;
  let wsum = 0;
  for (let k = 0; k < 12; k++) {
    const w = 12 - k;
    sum += characterX(tl, Math.max(0, frame - k)) * w;
    wsum += w;
  }
  return sum / wsum;
};

// ---------- light / camera / glow ----------

export const lightAt = (tl: Timeline, frame: number): number => {
  const i = sceneIndexAt(tl, frame);
  const s = tl.scenes[i];
  const prev = i > 0 ? tl.scenes[i - 1].light : s.light;
  let l = interpolate(frame, [s.from, s.from + 24], [prev, s.light], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  if (s.id === 'reveal') {
    // nervous flicker: short random dips
    const r = random(`flicker-${Math.floor(frame / 3)}`);
    if (r < 0.18) l *= 0.55 + r;
  }
  return l;
};

export type Camera = {scale: number; ox: number; oy: number; dx: number; dy: number};

const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Camera target inside one scene: zoom amount + zoom point at progress p (0..1). */
const sceneCamera = (tl: Timeline, i: number, frame: number) => {
  const s = tl.scenes[i];
  const p = clamp01((frame - s.from) / Math.max(1, s.to - s.from));
  const strong = CAMERA.emotional[s.id];
  if (strong) {
    // slower, stronger push toward Nori (eased so it keeps creeping in)
    const oy = s.id === 'reveal' ? CAMERA.revealFocusY : CAMERA.focusY;
    return {scale: 1 + (strong - 1) * ease(p), ox: characterX(tl, frame), oy};
  }
  return {scale: 1 + (CAMERA.push - 1) * p, ox: WIDTH / 2, oy: HEIGHT * 0.62};
};

/** Small shakes: when the trust bar hits 0% and when the padlock shakes. */
const shakeStarts = (tl: Timeline) => [
  tl.byId.notclose.from + Math.round(UI.notclose.shakeStart * FPS),
  tl.byId.trust.from + Math.round(UI.trust.dropEnd * FPS),
];

export const cameraAt = (tl: Timeline, frame: number): Camera => {
  const i = sceneIndexAt(tl, frame);
  const s = tl.scenes[i];
  let cam = sceneCamera(tl, i, frame);
  // without a cut, hand over smoothly from where the previous scene ended
  if (i > 0 && !s.cut) {
    const k = clamp01((frame - s.from) / CAMERA.blendFrames);
    if (k < 1) {
      const prev = sceneCamera(tl, i - 1, s.from - 1);
      const e = ease(k);
      cam = {
        scale: prev.scale + (cam.scale - prev.scale) * e,
        ox: prev.ox + (cam.ox - prev.ox) * e,
        oy: prev.oy + (cam.oy - prev.oy) * e,
      };
    }
  }
  let dx = 0;
  let dy = 0;
  for (const st of shakeStarts(tl)) {
    if (frame >= st && frame < st + CAMERA.shake.frames) {
      const fade = 1 - (frame - st) / CAMERA.shake.frames;
      dx = (random(`shx${frame}`) * 2 - 1) * CAMERA.shake.px * (0.5 + 0.5 * fade);
      dy = (random(`shy${frame}`) * 2 - 1) * CAMERA.shake.px * (0.5 + 0.5 * fade);
    }
  }
  return {...cam, dx, dy};
};

/** Particle clock: normal speed, slowed down during the reveal. */
export const particleTime = (tl: Timeline, frame: number): number => {
  const r = tl.byId.reveal;
  const slow = CAMERA.revealParticleSpeed;
  const speedAt = (f: number) => {
    if (f < r.from || f >= r.to + 15) return 1;
    const inK = clamp01((f - r.from) / 20);
    const outK = clamp01((r.to + 15 - f) / 15);
    return 1 - (1 - slow) * Math.min(inK, outK);
  };
  // integrate speed over frames (closed form outside the reveal window)
  if (frame <= r.from) return frame / FPS;
  let t = r.from / FPS;
  const end = Math.min(frame, r.to + 15);
  for (let f = r.from; f < end; f++) t += speedAt(f) / FPS;
  if (frame > end) t += (frame - end) / FPS;
  return t;
};

/** 0..1 strength of the BlurCut effect at this frame. */
export const cutAmount = (tl: Timeline, frame: number): number => {
  let a = 0;
  for (const c of tl.cuts) {
    const d = Math.abs(frame + 0.5 - c);
    if (d < 6) a = Math.max(a, 1 - d / 6);
  }
  return a;
};

export const glowAt = (tl: Timeline, frame: number): number => {
  let g = 0;
  for (const s of tl.scenes) {
    if (!s.glow) continue;
    const v = interpolate(frame, [s.from, s.from + 18, s.to - 12, s.to], [0, 0.35, 0.35, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    g = Math.max(g, v);
  }
  return g;
};

export const wordFrame = (s: TimedScene, word: string): number => {
  const w = s.words.find((x) => x.text.replace(/[^\w']/g, '').toLowerCase() === word.toLowerCase());
  return w ? w.from : s.from;
};
