/**
 * Nori puppet rig: gesture library + per-frame state (shared by every video).
 * Angles are CSS degrees (+ = clockwise). "left" means the screen-left arm/side.
 */
import {interpolate, random, spring} from 'remotion';
import {LAYOUT, RIG_MOTION as M} from '../script';
import {RIG} from '../rig.generated';

export const H = LAYOUT.characterHeight;
export const K = H / RIG.height; // rig canvas px -> screen px
export const RW = RIG.width * K;

/** A gesture that starts at `from` (frame). mirror = use the other side (left target / other arm). */
export type PoseSeg = {from: number; pose: string; mirror: boolean};
/** Head-only actions layered on top of any gesture. */
export type HeadAction = {frame: number; kind: 'nod' | 'look'};
export type Reaction = {frame: number; dir: number};

export type NoriInput = {
  segs: PoseSeg[];
  xAt: (frame: number) => number;
  total: number;
  fps: number;
  reactions?: Reaction[];
  heads?: HeadAction[];
  opacityAt?: (frame: number) => number;
  /** whole body mirrored (e.g. RIGHT shots facing left); gestures swap sides so they still read right */
  flipAt?: (frame: number) => boolean;
};

// ---------------- gesture library ----------------

export type G = {
  uL: number; fL: number; uR: number; fR: number; fsL: number; fsR: number;
  head: number; headY: number; sink: number; lift: number; lean: number; bright: number;
  waveL: number; waveR: number; wiggleL: number; wiggleR: number; swing: number;
  lids: number; squeeze: number; flip: number; sway: number;
};
const BASE: G = {
  uL: 0, fL: 0, uR: 0, fR: 0, fsL: 1, fsR: 1, head: 0, headY: 0, sink: 0, lift: 0, lean: 0, bright: 1,
  waveL: 0, waveR: 0, wiggleL: 0, wiggleR: 0, swing: 0, lids: 0, squeeze: 1, flip: 0, sway: 1,
};
const both = (upper: number, fore: number): Partial<G> => ({uL: upper, fL: fore, uR: -upper, fR: -fore});
/** one-arm helper: angles are given for the screen-left arm and mirrored for the right */
const arm = (left: boolean, upper: number, fore: number, extra: Partial<G> = {}): Partial<G> =>
  left ? {uL: upper, fL: fore, ...extra} : {uR: -upper, fR: -fore, ...extra};

export const GESTURES = [
  'idle', 'walk', 'point', 'pointLeft', 'pointRight', 'presentUp', 'wave', 'happy', 'happyJump', 'think', 'shrug',
  'handOnHeart', 'reachOut', 'hug', 'handsOnHips', 'hips', 'sad', 'peace', 'lookUp', 'turnAway', 'walkAway',
] as const;

/** Target values of a gesture. */
export const target = (pose: string, mirror: boolean): G => {
  const P = M.point;
  switch (pose) {
    case 'walk':
      return {...BASE, swing: M.walkSwing};
    case 'point': // Black video: mirror = point left
    case 'pointLeft':
    case 'pointRight': {
      const left = pose === 'pointLeft' || (pose === 'point' && mirror);
      return {...BASE, ...arm(left, P.upper, P.fore, left ? {wiggleL: P.wiggle} : {wiggleR: P.wiggle}), head: left ? -P.head : P.head};
    }
    case 'presentUp': // palm up, out to the side at chest height (screen-left arm; mirror = right arm)
      return {...BASE, ...arm(!mirror, 45, 50, mirror ? {wiggleR: 3} : {wiggleL: 3}), head: mirror ? 4 : -4};
    case 'wave':
      return {...BASE, ...arm(mirror, M.wave.upper, M.wave.fore, mirror ? {waveL: M.wave.wave} : {waveR: M.wave.wave})};
    case 'happy':
    case 'happyJump':
      return {...BASE, ...both(M.happy.upper, M.happy.fore), waveL: M.happy.wave, waveR: M.happy.wave};
    case 'think':
      return {...BASE, uL: M.think.upper, fL: M.think.fore, fsL: M.think.foreScale, head: M.think.head};
    case 'shrug':
      return {...BASE, ...both(M.shrug.upper, M.shrug.fore), lift: 4, head: 6};
    case 'handOnHeart': // character's right hand (screen-left) on the chest, head a little down
      return {...BASE, uL: -25, fL: -135, head: 6, headY: 4, lids: 0.35};
    case 'reachOut': // slowly toward the right (mirror = left)
      return {...BASE, ...arm(mirror, 60, 10), head: mirror ? -5 : 5, lean: mirror ? -2 : 2};
    case 'hug': // both arms wrap forward around someone on the right (mirror = left)
      return mirror
        ? {...BASE, uR: 50, fR: 70, uL: 80, fL: -45, head: -6, squeeze: 0.97, lean: -3}
        : {...BASE, uL: -50, fL: -70, uR: -80, fR: 45, head: 6, squeeze: 0.97, lean: 3};
    case 'hips':
    case 'handsOnHips':
      return {...BASE, ...both(M.hips.upper, M.hips.fore), lean: pose === 'handsOnHips' ? -3 : 0};
    case 'sad':
      return {...BASE, ...both(M.sad.upper, M.sad.fore), head: M.sad.head, sink: M.sad.sink, bright: M.sad.brightness};
    case 'peace': // eyes closed, slow peaceful sway
      return {...BASE, lids: 1, sway: 2.2, head: 3};
    case 'lookUp':
      return {...BASE, head: -4, headY: -8, ...both(-4, 6)};
    case 'turnAway':
      return {...BASE, ...both(M.sad.upper, M.sad.fore), flip: 1, bright: 0.85, head: 4};
    case 'walkAway':
      return {...BASE, ...both(M.sad.upper, M.sad.fore), flip: 1, bright: 0.8, swing: 6};
    default:
      return BASE;
  }
};

const KEYS = Object.keys(BASE) as (keyof G)[];

export const segIndexAt = (segs: PoseSeg[], frame: number) => {
  let idx = 0;
  segs.forEach((s, i) => {
    if (frame >= s.from) idx = i;
  });
  return idx;
};

const SIDED = ['presentUp', 'wave', 'reachOut', 'hug', 'point'];
/** When the body is mirrored, swap a gesture's side so it still points / reaches the same way on screen. */
const sided = (pose: string, mirror: boolean, flipped: boolean): G => {
  if (!flipped) return target(pose, mirror);
  if (pose === 'pointLeft') return target('pointRight', mirror);
  if (pose === 'pointRight') return target('pointLeft', mirror);
  return target(pose, SIDED.includes(pose) ? !mirror : mirror);
};

/** Spring-blended gesture values (8-12 frame transitions; reachOut is slower). */
export const gestureAt = (segs: PoseSeg[], frame: number, fps: number, flipped = false) => {
  const idx = segIndexAt(segs, frame);
  const seg = segs[idx];
  const cur = sided(seg.pose, seg.mirror, flipped);
  const t = frame - seg.from;
  if (idx === 0) return {g: cur, idx, t};
  const prev = sided(segs[idx - 1].pose, segs[idx - 1].mirror, flipped);
  const slow = seg.pose === 'reachOut' ? 2.2 : 1;
  const k = spring({frame: t / slow, fps, durationInFrames: M.transitionFrames + 4, config: {damping: 14, stiffness: 170}});
  const g = {} as G;
  KEYS.forEach((key) => {
    g[key] = prev[key] + (cur[key] - prev[key]) * k;
  });
  return {g, idx, t};
};

// ---------------- per-frame state ----------------

export type NoriState = {
  x: number; y: number; lean: number; scale: number; flipX: number; breathe: number; opacity: number; bright: number;
  uL: number; fL: number; uR: number; fR: number; fsL: number; fsR: number;
  head: number; headY: number; headFlip: number; lid: number; pose: string; prevPose: string | null; t: number;
};

export const makeNoriRig = (input: NoriInput) => {
  const {segs, total, fps} = input;
  // breathing phase integrated so slower breathing (sad) never jumps
  const breath = new Float64Array(total + 2);
  for (let f = 1; f <= total + 1; f++) {
    const {g} = gestureAt(segs, f, fps);
    const sadAmt = Math.max(0, Math.min(1, (1 - g.bright) / (1 - M.sad.brightness)));
    breath[f] = breath[f - 1] + 1 / ((2.8 + (M.sad.breathSeconds - 2.8) * sadAmt) * fps);
  }
  const blinks: number[] = [];
  for (let f = 40, i = 0; f < total; i++) {
    blinks.push(f);
    f += Math.round((M.blinkEvery[0] + random(`blink${i}`) * (M.blinkEvery[1] - M.blinkEvery[0])) * fps);
  }
  const reactions = input.reactions ?? [];
  const heads = input.heads ?? [];

  const stateAt = (frame: number): NoriState => {
    const flipped = input.flipAt ? input.flipAt(frame) : false;
    const {g, idx, t} = gestureAt(segs, frame, fps, flipped);
    const seg = segs[idx];
    const prev = idx > 0 ? segs[idx - 1] : null;
    const time = frame / fps;
    const x = input.xAt(frame);

    let y = 4 * Math.sin((2 * Math.PI * time) / 3) + g.sink - g.lift;
    const intro = spring({frame, fps, durationInFrames: LAYOUT.introFrames, config: {damping: 14, stiffness: 160}});
    const introScale = interpolate(intro, [0, 1], [0.9, 1]);
    const introOpacity = interpolate(frame, [0, LAYOUT.introFrames], [0.5, 1], {extrapolateRight: 'clamp'});
    const squash = prev ? interpolate(spring({frame: t, fps, config: {damping: 12, stiffness: 180}}), [0, 1], [0.98, 1]) : 1;

    if (seg.pose === 'walk' || seg.pose === 'walkAway') y -= 10 * Math.abs(Math.sin(2 * Math.PI * time));
    if (seg.pose === 'happy' || seg.pose === 'happyJump') {
      const jump = (start: number) =>
        Math.max(0, spring({frame: t - start, fps, config: {damping: 9, stiffness: 220}}) - spring({frame: t - start - 6, fps, config: {damping: 9, stiffness: 220}}));
      y -= 30 * (jump(2) + jump(16));
    }

    // reactions to new cards / pills: 8 px hop + head turns toward it
    let reactTurn = 0;
    for (const r of reactions) {
      const rt = frame - r.frame;
      if (rt < 0 || rt > M.reactSeconds * fps + 20) continue;
      y -= M.reactHop * Math.max(0, spring({frame: rt, fps, config: {damping: 10, stiffness: 260}}) - spring({frame: rt - 5, fps, config: {damping: 10, stiffness: 260}}));
      reactTurn += M.reactHeadTurn * r.dir * (spring({frame: rt, fps, config: {damping: 14, stiffness: 160}}) - spring({frame: rt - Math.round(M.reactSeconds * fps), fps, config: {damping: 14, stiffness: 160}}));
    }

    // head actions: nod (down-up twice), look around (left, then right, flipping the head)
    let headY = g.headY;
    let headRot = 0;
    let headFlip = 1;
    for (const h of heads) {
      const ht = frame - h.frame;
      if (h.kind === 'nod' && ht >= 0 && ht < 28) headY += 9 * Math.pow(Math.sin((ht / 14) * Math.PI), 2);
      if (h.kind === 'look' && ht >= 0 && ht < 50) {
        const a = spring({frame: ht, fps, config: {damping: 14, stiffness: 140}});
        const b = spring({frame: ht - 18, fps, config: {damping: 14, stiffness: 140}});
        const c = spring({frame: ht - 36, fps, config: {damping: 14, stiffness: 140}});
        const turn = -a + 2 * b - c; // left -> right -> back
        headRot += 9 * turn;
        y += 0;
        if (b > 0.5 && c < 0.5) headFlip = -1;
      }
    }

    const sw = Math.sin((2 * Math.PI * time) / M.armSwingSeconds);
    const swR = Math.sin((2 * Math.PI * time) / M.armSwingSeconds + 0.7);
    const wave = Math.sin(2 * Math.PI * 2.2 * time);
    const wiggle = Math.sin(2 * Math.PI * 3 * time);
    const walk = Math.sin(2 * Math.PI * 2 * time);
    const head = g.head + M.headSway * g.sway * Math.sin((2 * Math.PI * time) / (M.headSwaySeconds * (g.sway > 1.5 ? 1.6 : 1))) + reactTurn + headRot;

    let lid = g.lids;
    for (const b of blinks) {
      const bt = frame - b;
      if (bt >= 0 && bt <= M.blinkFrames) lid = Math.max(lid, Math.sin((bt / M.blinkFrames) * Math.PI));
    }

    return {
      x,
      y,
      lean: g.lean + (g.flip > 0.5 ? 0 : 0),
      scale: squash * introScale * g.squeeze,
      flipX: (1 - 2 * g.flip) * (flipped ? -1 : 1), // passes through 0: reads as turning around
      breathe: 1 + 0.0075 * (1 - Math.cos(2 * Math.PI * breath[Math.max(0, Math.min(frame, total + 1))])),
      opacity: introOpacity * (input.opacityAt ? input.opacityAt(frame) : 1),
      bright: g.bright,
      uL: g.uL + M.armSwing * sw + g.swing * walk + 0.25 * g.waveL * wave,
      uR: g.uR - M.armSwing * swR - g.swing * walk - 0.25 * g.waveR * wave,
      fL: g.fL + g.waveL * wave + g.wiggleL * wiggle + 0.5 * g.swing * walk,
      fR: g.fR - g.waveR * wave - g.wiggleR * wiggle - 0.5 * g.swing * walk,
      fsL: g.fsL,
      fsR: g.fsR,
      head,
      headY,
      headFlip,
      lid,
      pose: seg.pose,
      prevPose: prev?.pose ?? null,
      t,
    };
  };
  return {stateAt};
};

// ---------------- forward kinematics: where is a hand on screen? ----------------

const rot = (p: [number, number], c: readonly number[], deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  return [c[0] + dx * Math.cos(a) - dy * Math.sin(a), c[1] + dx * Math.sin(a) + dy * Math.cos(a)];
};
const HAND = {left: [67, 865] as [number, number], right: [500, 870] as [number, number]};

/** Screen position of the centre of a hand (side = screen side of the arm). */
export const handScreen = (s: NoriState, side: 'left' | 'right'): {x: number; y: number} => {
  const P = RIG.pivots;
  const left = side === 'left';
  const elbow = left ? P.elbowLeft : P.elbowRight;
  const shoulder = left ? P.armLeft : P.armRight;
  const fs = left ? s.fsL : s.fsR;
  let h: [number, number] = [elbow[0] + (HAND[side][0] - elbow[0]) * fs, elbow[1] + (HAND[side][1] - elbow[1]) * fs];
  h = rot(h, elbow, left ? s.fL : s.fR);
  h = rot(h, shoulder, left ? s.uL : s.uR);
  // canvas -> body space (origin at the feet centre), then flip / scale / lean
  let bx = (h[0] * K - RW / 2) * s.flipX * s.scale;
  let by = (h[1] * K - H) * s.scale * s.breathe;
  [bx, by] = rot([bx, by], [0, 0], s.lean);
  return {x: s.x + bx, y: LAYOUT.feetY + s.y + by};
};
