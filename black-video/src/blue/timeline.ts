/** Blue video: turns blueScript.ts (+ optional voice timing) into frames. */
import {Easing, interpolate, random} from 'remotion';
import {BLUE_END_HOLD, BLUE_SCENES, BlueScene, SHOT_CAMERA, SHOT_X, ShotType} from '../blueScript';
import {FPS, HEIGHT, WIDTH} from '../script';
import {HeadAction, PoseSeg} from '../rig/noriRig';
import {TimedWord, splitWords} from '../timeline';

export type BlueVoice = {lead: number; lines: {start: number; end: number}[]; words?: {word: string; start: number; end: number}[]};
export type BTScene = BlueScene & {from: number; to: number; words: TimedWord[]};
type Move = {from: number; to: number; x0: number; x1: number; op0: number; op1: number};

export type ShotT = {from: number; type: ShotType; x: number; cut: 'hard' | 'blur'};

export type BlueTimeline = {
  shots: ShotT[];
  blurCuts: number[];
  scenes: BTScene[];
  byId: Record<string, BTScene>;
  total: number;
  cuts: number[];
  segs: PoseSeg[];
  heads: HeadAction[];
  moves: Move[];
};

const sec = (s: number) => Math.round(s * FPS);
const clean = (w: string) => w.replace(/[^\w']/g, '').toLowerCase();

const evenWords = (line: string, from: number, speak: number): TimedWord[] => {
  const words = splitWords(line);
  if (!words.length) return [];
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

export const blueWordFrame = (s: BTScene, word: string): number => {
  const w = s.words.find((x) => clean(x.text) === word.toLowerCase());
  return w ? w.from : s.from;
};

export const buildBlueTimeline = (total: number, voice: BlueVoice | null): BlueTimeline => {
  const spoken = BLUE_SCENES.filter((s) => s.line);
  const useVoice = !!voice && voice.lines.length === spoken.length;
  // scene starts: from the voice (line starts) or from the script
  const starts: number[] = [];
  const speaks: number[] = [];
  if (useVoice) {
    let li = 0;
    BLUE_SCENES.forEach((s, i) => {
      if (s.line) {
        const L = voice!.lines[li++];
        starts.push(i === 0 ? 0 : sec(L.start - 0.1));
        speaks.push(L.end - L.start);
      } else {
        // transition between two lines: in the pause, at most 1.2 s long
        const prevEnd = voice!.lines[li - 1].end;
        const nextStart = voice!.lines[li].start;
        starts.push(sec(Math.max(prevEnd + 0.1, nextStart - 1.2)));
        speaks.push(0);
      }
    });
  } else {
    BLUE_SCENES.forEach((s) => {
      starts.push(sec(s.start));
      speaks.push(s.speak);
    });
  }
  const scenes: BTScene[] = BLUE_SCENES.map((s, i) => {
    const from = starts[i];
    return {...s, from, to: i + 1 < BLUE_SCENES.length ? starts[i + 1] : total, words: evenWords(s.line, from + 3, speaks[i])};
  });
  const byId = Object.fromEntries(scenes.map((s) => [s.id, s]));

  // shots (quick cuts; Nori appears at the shot's position)
  const shots: ShotT[] = [];
  for (const sc of scenes) {
    for (const sh of sc.shots) {
      const f = (sh.atWord ? blueWordFrame(sc, sh.atWord) : sc.from) + sec((sh.at ?? 0) + (sh.offset ?? 0));
      shots.push({from: f, type: sh.type, x: sh.x ?? SHOT_X[sh.type], cut: sh.cut ?? 'hard'});
    }
  }
  shots.sort((a, b) => a.from - b.from);
  const shotXAt = (f: number) => {
    let x = shots[0]?.x ?? 960;
    for (const sh of shots) if (f >= sh.from) x = sh.x;
    return x;
  };

  // Nori's gestures, head actions and walks
  const segs: PoseSeg[] = [];
  const heads: HeadAction[] = [];
  const moves: Move[] = [];
  let x = 960;
  let op = 1;
  for (const s of scenes) {
    for (const b of s.beats) {
      const f = (b.atWord ? blueWordFrame(s, b.atWord) : s.from) + sec((b.at ?? 0) + (b.offset ?? 0));
      if (b.gesture) segs.push({from: f, pose: b.gesture, mirror: !!b.mirror});
      if (b.head) heads.push({frame: f + (b.gesture ? 4 : 0), kind: b.head});
      if (b.walkTo !== undefined) {
        const to = f + sec(b.walkSeconds ?? 0.8);
        const op1 = b.fadeTo ?? op;
        x = b.fadeTo === 1 && op === 0 ? x : shotXAt(f); // walking back in starts where he faded out
        moves.push({from: f, to, x0: x, x1: b.walkTo, op0: op, op1});
        x = b.walkTo;
        op = op1;
      }
    }
  }
  segs.sort((a, b) => a.from - b.from);
  return {shots, blurCuts: shots.filter((sh) => sh.cut === 'blur').map((sh) => sh.from), scenes, byId, total, cuts: scenes.filter((s) => s.cut).map((s) => s.from), segs, heads, moves};
};

export const sceneAt = (tl: BlueTimeline, frame: number) => {
  let i = 0;
  tl.scenes.forEach((s, k) => {
    if (frame >= s.from) i = k;
  });
  return i;
};

export const shotAt = (tl: BlueTimeline, frame: number): ShotT => {
  let s = tl.shots[0];
  for (const sh of tl.shots) if (frame >= sh.from) s = sh;
  return s;
};

/** Nori's x: the current shot's position, unless he is walking (or has walked) inside this shot. */
export const noriX = (tl: BlueTimeline, frame: number): number => {
  const sh = shotAt(tl, frame);
  let x = sh.x;
  for (const m of tl.moves) {
    if (m.to <= sh.from && m.from < sh.from) continue; // a walk from an earlier shot does not carry over
    if (frame >= m.to && m.from >= sh.from) x = m.x1;
    else if (frame >= m.from && frame < m.to) return interpolate(frame, [m.from, m.to], [m.x0, m.x1], {easing: Easing.inOut(Easing.cubic)});
  }
  return x;
};

export const noriVisible = (tl: BlueTimeline, frame: number) => shotAt(tl, frame).type !== 'none';
/** RIGHT shots: Nori is mirrored to face left. */
export const noriFlipped = (tl: BlueTimeline, frame: number) => shotAt(tl, frame).type === 'right';

export const noriOpacity = (tl: BlueTimeline, frame: number): number => {
  if (!noriVisible(tl, frame)) return 0;
  let o = 1;
  for (const m of tl.moves) {
    if (frame >= m.to) o = m.op1;
    else if (frame >= m.from) return interpolate(frame, [m.from, m.to], [m.op0, m.op1]);
  }
  return o;
};

export const blueLight = (tl: BlueTimeline, frame: number): number => {
  const i = sceneAt(tl, frame);
  const s = tl.scenes[i];
  const prev = i > 0 ? (tl.scenes[i - 1].lightEnd ?? tl.scenes[i - 1].light) : s.light;
  const inScene = interpolate(frame, [s.from, s.to], [s.light, s.lightEnd ?? s.light], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return interpolate(frame, [s.from, s.from + 24], [prev, inScene], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
};

/** Camera per shot: close = 1.8x on his upper body with a slow push, wide = 0.7x, others 1.00 -> 1.03. */
export const blueCamera = (tl: BlueTimeline, frame: number, shakes: number[]) => {
  const sh = shotAt(tl, frame);
  const i = tl.shots.indexOf(sh);
  const end = i + 1 < tl.shots.length ? tl.shots[i + 1].from : tl.total;
  const p = Math.max(0, Math.min(1, (frame - sh.from) / Math.max(1, end - sh.from)));
  let scale = 1 + SHOT_CAMERA.normalPush * p;
  let ox = WIDTH / 2;
  let oy = HEIGHT * 0.62;
  if (sh.type === 'close') {
    scale = SHOT_CAMERA.close.scale + SHOT_CAMERA.close.push * p;
    ox = noriX(tl, frame);
    oy = SHOT_CAMERA.close.focusY;
  } else if (sh.type === 'wide') {
    scale = SHOT_CAMERA.wide.scale + 0.02 * p;
    ox = WIDTH / 2;
    oy = SHOT_CAMERA.wide.focusY;
  }
  let dx = 0;
  let dy = 0;
  for (const st of shakes) {
    if (frame >= st && frame < st + 8) {
      dx = (random(`bsx${frame}`) * 2 - 1) * 5;
      dy = (random(`bsy${frame}`) * 2 - 1) * 5;
    }
  }
  return {scale, ox, oy, dx, dy, type: sh.type};
};

export const blueTotalFrames = (voice: BlueVoice | null) => {
  if (voice && voice.lines.length) return Math.ceil((voice.lines[voice.lines.length - 1].end + BLUE_END_HOLD + 0.3) * FPS);
  const last = BLUE_SCENES[BLUE_SCENES.length - 1];
  return Math.ceil((last.start + last.speak + 0.6 + BLUE_END_HOLD) * FPS);
};
