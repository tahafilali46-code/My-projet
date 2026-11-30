/** Turns script.ts into frame numbers: scene ranges, word timings, character state, light. */
import {Easing, interpolate, random} from 'remotion';
import {FPS, LAYOUT, Pose, SCENES, Scene, SceneId} from './script';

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
    for (const p of s.poses ?? []) segs.push({from: s.from + sec(p.at), pose: p.pose, mirror: !!p.mirror});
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

/** Slow zoom 1.00 -> 1.03 over each shot (a shot ends at a cut). */
export const cameraZoom = (tl: Timeline, frame: number): number => {
  const bounds = [0, ...tl.cuts, tl.total];
  for (let i = 0; i < bounds.length - 1; i++) {
    if (frame >= bounds[i] && frame < bounds[i + 1]) {
      return interpolate(frame, [bounds[i], bounds[i + 1]], [1, 1.03]);
    }
  }
  return 1.03;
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
