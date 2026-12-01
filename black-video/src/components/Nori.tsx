import React, {useMemo} from 'react';
import {Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FPS, LAYOUT, NORI_GLOW, Pose, RIG_MOTION as M} from '../script';
import {C} from '../theme';
import {RIG} from '../rig.generated';
import {buildSfx} from '../sfx';
import {PoseSeg, Timeline, characterX, poseSegments} from '../timeline';
import {NoriSvg} from './NoriSvg';

const H = LAYOUT.characterHeight;
const W_SVG = Math.round((H * 300) / 400);
const BOX_W = 700; // wide enough for any PNG pose
const K = H / RIG.height; // rig canvas -> screen
const RW = RIG.width * K;

/** Which PNG to use for a pose (falls back to idle.png), or null to draw the vector Nori. */
export const pngFor = (pose: Pose, files: string[]): string | null => {
  if (files.includes(`nori/${pose}.png`)) return `nori/${pose}.png`;
  if (files.includes('nori/idle.png')) return 'nori/idle.png';
  return null;
};

const hasRig = (files: string[]) => files.includes('nori/rig/body.png');

// ---------------- gestures ----------------

type G = {
  uL: number; fL: number; uR: number; fR: number; fsL: number; fsR: number;
  head: number; sink: number; bright: number; waveL: number; waveR: number; wiggleL: number; wiggleR: number; swing: number;
};
const BASE: G = {uL: 0, fL: 0, uR: 0, fR: 0, fsL: 1, fsR: 1, head: 0, sink: 0, bright: 1, waveL: 0, waveR: 0, wiggleL: 0, wiggleR: 0, swing: 0};

/** Both arms the same way (right arm mirrored). */
const both = (upper: number, fore: number): Partial<G> => ({uL: upper, fL: fore, uR: -upper, fR: -fore});

/** Target values for a gesture. "left" = the screen-left arm / pointing to screen-left. */
const target = (pose: Pose, left: boolean): G => {
  switch (pose) {
    case 'walk':
      return {...BASE, swing: M.walkSwing};
    case 'point':
      return left
        ? {...BASE, uL: M.point.upper, fL: M.point.fore, head: -M.point.head, wiggleL: M.point.wiggle}
        : {...BASE, uR: -M.point.upper, fR: -M.point.fore, head: M.point.head, wiggleR: M.point.wiggle};
    case 'happy':
      return {...BASE, ...both(M.happy.upper, M.happy.fore), waveL: M.happy.wave, waveR: M.happy.wave};
    case 'wave':
      return left
        ? {...BASE, uL: M.wave.upper, fL: M.wave.fore, waveL: M.wave.wave}
        : {...BASE, uR: -M.wave.upper, fR: -M.wave.fore, waveR: M.wave.wave};
    case 'think':
      return {...BASE, uL: M.think.upper, fL: M.think.fore, fsL: M.think.foreScale, head: M.think.head};
    case 'sad':
      return {...BASE, ...both(M.sad.upper, M.sad.fore), head: M.sad.head, sink: M.sad.sink, bright: M.sad.brightness};
    case 'shrug':
      return {...BASE, ...both(M.shrug.upper, M.shrug.fore)};
    case 'hips':
      return {...BASE, ...both(M.hips.upper, M.hips.fore)};
    default:
      return BASE;
  }
};

const segIndexAt = (segs: PoseSeg[], frame: number) => {
  let idx = 0;
  segs.forEach((s, i) => {
    if (frame >= s.from) idx = i;
  });
  return idx;
};

/** Spring-blended gesture values at a frame. */
const gestureAt = (segs: PoseSeg[], frame: number, fps: number): {g: G; idx: number; t: number} => {
  const idx = segIndexAt(segs, frame);
  const seg = segs[idx];
  const cur = target(seg.pose, seg.mirror);
  const t = frame - seg.from;
  if (idx === 0) return {g: cur, idx, t};
  const prev = target(segs[idx - 1].pose, segs[idx - 1].mirror);
  const k = spring({frame: t, fps, durationInFrames: M.transitionFrames + 4, config: {damping: 14, stiffness: 170}});
  const g = {} as G;
  (Object.keys(BASE) as (keyof G)[]).forEach((key) => {
    g[key] = prev[key] + (cur[key] - prev[key]) * k;
  });
  return {g, idx, t};
};

// ---------------- the component ----------------

export const Nori: React.FC<{tl: Timeline; files: string[]}> = ({tl, files}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const segs = useMemo(() => poseSegments(tl), [tl]);
  const rig = hasRig(files);

  // breathing phase is integrated so slower breathing (sad) never jumps
  const breathPhase = useMemo(() => {
    const out = new Float64Array(tl.total + 1);
    for (let f = 1; f <= tl.total; f++) {
      const {g} = gestureAt(segs, f, FPS);
      const sadAmt = (1 - g.bright) / (1 - M.sad.brightness || 1);
      const period = 2.8 + (M.sad.breathSeconds - 2.8) * Math.max(0, Math.min(1, sadAmt));
      out[f] = out[f - 1] + 1 / (period * FPS);
    }
    return out;
  }, [tl, segs]);

  // blinks every 3-4 s
  const blinks = useMemo(() => {
    const out: number[] = [];
    let f = 40;
    let i = 0;
    while (f < tl.total) {
      out.push(f);
      f += Math.round((M.blinkEvery[0] + random(`blink${i++}`) * (M.blinkEvery[1] - M.blinkEvery[0])) * FPS);
    }
    return out;
  }, [tl]);

  // small surprise reaction to every new card / pill / bubble
  const reactions = useMemo(
    () =>
      buildSfx(tl)
        .filter((e) => /^(card|pill|bubble)/.test(e.label))
        .map((e) => {
          const nx = characterX(tl, e.frame);
          const dir = nx < 900 ? 1 : nx > 1020 ? -1 : e.frame < tl.byId.secret.from ? -1 : 1;
          return {frame: e.frame, dir};
        }),
    [tl],
  );

  const {g, idx, t} = gestureAt(segs, frame, fps);
  const seg = segs[idx];
  const prev = idx > 0 ? segs[idx - 1] : null;
  const x = characterX(tl, frame);
  const time = frame / fps;

  // breathing + idle bob
  const breathe = 1 + 0.0075 * (1 - Math.cos(2 * Math.PI * breathPhase[Math.min(frame, tl.total)]));
  let y = 4 * Math.sin((2 * Math.PI * time) / 3) + g.sink;

  // intro: already centre stage at frame 0, soft fade + small pop (0.9 -> 1.0)
  const intro = spring({frame, fps, durationInFrames: LAYOUT.introFrames, config: {damping: 14, stiffness: 160}});
  const introScale = interpolate(intro, [0, 1], [0.9, 1]);
  const introOpacity = interpolate(frame, [0, LAYOUT.introFrames], [0.5, 1], {extrapolateRight: 'clamp'});

  // small squash on every gesture change
  const squash = prev ? interpolate(spring({frame: t, fps, config: {damping: 12, stiffness: 180}}), [0, 1], [0.98, 1]) : 1;

  // walking hop: twice per second
  if (seg.pose === 'walk') y -= 10 * Math.abs(Math.sin(2 * Math.PI * time));

  // happy: two small jumps
  if (seg.pose === 'happy') {
    const jump = (start: number) => {
      const p = spring({frame: t - start, fps, config: {damping: 9, stiffness: 220}});
      const back = spring({frame: t - start - 6, fps, config: {damping: 9, stiffness: 220}});
      return Math.max(0, p - back);
    };
    y -= 30 * (jump(2) + jump(16));
  }

  // reactions: 8 px hop + head turns toward the new element
  let reactTurn = 0;
  for (const r of reactions) {
    const rt = frame - r.frame;
    if (rt < 0 || rt > M.reactSeconds * fps + 20) continue;
    const up = spring({frame: rt, fps, config: {damping: 10, stiffness: 260}});
    const down = spring({frame: rt - 5, fps, config: {damping: 10, stiffness: 260}});
    y -= M.reactHop * Math.max(0, up - down);
    const turnIn = spring({frame: rt, fps, config: {damping: 14, stiffness: 160}});
    const turnOut = spring({frame: rt - Math.round(M.reactSeconds * fps), fps, config: {damping: 14, stiffness: 160}});
    reactTurn += M.reactHeadTurn * r.dir * (turnIn - turnOut);
  }

  // always-on sway + gesture oscillations
  const head = g.head + M.headSway * Math.sin((2 * Math.PI * time) / M.headSwaySeconds) + reactTurn;
  const sw = Math.sin((2 * Math.PI * time) / M.armSwingSeconds);
  const wave = Math.sin(2 * Math.PI * 2.2 * time);
  const wiggle = Math.sin(2 * Math.PI * 3 * time);
  const walk = Math.sin(2 * Math.PI * 2 * time);
  // upper arms: gesture + gentle swing; forearms: gesture + wave / wiggle from the elbow
  const swingR = Math.sin((2 * Math.PI * time) / M.armSwingSeconds + 0.7);
  const uL = g.uL + M.armSwing * sw + g.swing * walk + 0.25 * g.waveL * wave;
  const uR = g.uR - M.armSwing * swingR - g.swing * walk - 0.25 * g.waveR * wave;
  const fL = g.fL + g.waveL * wave + g.wiggleL * wiggle + 0.5 * g.swing * walk;
  const fR = g.fR - g.waveR * wave - g.wiggleR * wiggle - 0.5 * g.swing * walk;

  // blink: eyelids 0 -> 1 -> 0 over 6 frames
  let lid = 0;
  for (const b of blinks) {
    const bt = frame - b;
    if (bt >= 0 && bt <= M.blinkFrames) lid = Math.sin((bt / M.blinkFrames) * Math.PI);
  }

  const gp = NORI_GLOW.strength * (0.85 + 0.15 * Math.sin((2 * Math.PI * time) / NORI_GLOW.pulseSeconds));
  const glow = gp > 0
    ? `drop-shadow(0 0 6px rgba(170,255,240,${(0.85 * gp).toFixed(3)})) drop-shadow(0 0 22px rgba(61,214,196,${(0.75 * gp).toFixed(3)})) drop-shadow(0 0 55px rgba(61,214,196,${(0.5 * gp).toFixed(3)}))`
    : '';
  const filters = [glow, g.bright < 1 ? `brightness(${g.bright.toFixed(3)})` : ''].filter(Boolean).join(' ');

  const container: React.CSSProperties = {
    position: 'absolute',
    left: x - (rig ? RW : BOX_W) / 2,
    top: LAYOUT.feetY - H,
    width: rig ? RW : BOX_W,
    height: H,
    transform: `translateY(${y}px) scale(${squash * introScale}) scaleY(${breathe})`,
    opacity: introOpacity,
    transformOrigin: '50% 100%',
    filter: filters,
  };

  return (
    <>
      <div style={container}>
        {rig ? (
          <RigLayers uL={uL} fL={fL} uR={uR} fR={fR} fsL={g.fsL} fsR={g.fsR} head={head} lid={lid}
            pose={seg.pose} prevPose={prev?.pose ?? null} t={t} />
        ) : (
          <PoseImage pose={seg.pose} files={files} walkPhase={(time * 2) % 1} blink={lid} uid={`nori-${idx}`} />
        )}
      </div>
      <Sparkles x={x} y={y} time={time} opacity={introOpacity} />
    </>
  );
};

// ---------------- rig layers ----------------

const layerStyle = (pivot: readonly number[], transform: string): React.CSSProperties => ({
  position: 'absolute',
  left: 0,
  top: 0,
  width: RW,
  height: H,
  transformOrigin: `${pivot[0] * K}px ${pivot[1] * K}px`,
  transform,
});

const headFile = (pose: Pose | null) =>
  pose && (RIG.expressions as readonly string[]).includes(pose) ? `nori/rig/head_${pose}.png` : 'nori/rig/head.png';

const RigLayers: React.FC<{
  uL: number; fL: number; uR: number; fR: number; fsL: number; fsR: number; head: number; lid: number;
  pose: Pose; prevPose: Pose | null; t: number;
}> = ({uL, fL, uR, fR, fsL, fsR, head, lid, pose, prevPose, t}) => {
  const cur = headFile(pose);
  const old = headFile(prevPose);
  const faceFade = cur !== old ? Math.min(1, t / 8) : 1;
  const P = RIG.pivots;
  const lidStyle = (side: 'left' | 'right'): React.CSSProperties => {
    const e = RIG.eyes[side];
    return {
      position: 'absolute', left: 0, top: 0, width: RW, height: H,
      transformOrigin: `${e.cx * K}px ${(e.cy - e.ry) * K}px`,
      transform: `scaleY(${lid})`,
      opacity: lid > 0.02 ? 1 : 0,
    };
  };
  return (
    <>
      <div style={layerStyle(P.neck, `rotate(${head}deg)`)}>
        {faceFade < 1 && <Img src={staticFile(old)} style={{position: 'absolute', width: RW, height: H}} />}
        <Img src={staticFile(cur)} style={{position: 'absolute', width: RW, height: H, opacity: faceFade}} />
        <Img src={staticFile('nori/rig/eyelid_left.png')} style={lidStyle('left')} />
        <Img src={staticFile('nori/rig/eyelid_right.png')} style={lidStyle('right')} />
      </div>
      <Img src={staticFile('nori/rig/body.png')} style={layerStyle(P.feet, 'none')} />
      {/* upper arms go under the scarf (hides the shoulder joint) */}
      <Img src={staticFile('nori/rig/arm_left_upper.png')} style={layerStyle(P.armLeft, `rotate(${uL}deg)`)} />
      <Img src={staticFile('nori/rig/arm_right_upper.png')} style={layerStyle(P.armRight, `rotate(${uR}deg)`)} />
      <Img src={staticFile('nori/rig/scarf.png')} style={layerStyle(P.feet, 'none')} />
      {/* forearms + hands (with the round elbow cap) ride on the upper arm and bend at the elbow, in front of the scarf */}
      <div style={layerStyle(P.armLeft, `rotate(${uL}deg)`)}>
        <Img src={staticFile('nori/rig/arm_left_fore.png')} style={layerStyle(P.elbowLeft, `rotate(${fL}deg) scale(${fsL})`)} />
      </div>
      <div style={layerStyle(P.armRight, `rotate(${uR}deg)`)}>
        <Img src={staticFile('nori/rig/arm_right_fore.png')} style={layerStyle(P.elbowRight, `rotate(${fR}deg) scale(${fsR})`)} />
      </div>
    </>
  );
};

// ---------------- fallback (no rig): whole-pose pictures or vector Nori ----------------

const PoseImage: React.FC<{pose: Pose; files: string[]; walkPhase: number; blink: number; uid: string}> = ({
  pose, files, walkPhase, blink, uid,
}) => {
  const png = pngFor(pose, files);
  return (
    <div style={{position: 'absolute', left: 0, bottom: 0, width: BOX_W, display: 'flex', justifyContent: 'center', alignItems: 'flex-end'}}>
      {png ? (
        <Img src={staticFile(png)} style={{height: H, width: 'auto', display: 'block'}} />
      ) : (
        <div style={{width: W_SVG, height: H}}>
          <NoriSvg pose={pose} walkPhase={walkPhase} blink={blink} uid={uid} />
        </div>
      )}
    </div>
  );
};

const Sparkles: React.FC<{x: number; y: number; time: number; opacity: number}> = ({x, y, time, opacity}) => (
  <>
    {new Array(NORI_GLOW.sparkles).fill(0).map((_, i) => {
      const cycle = NORI_GLOW.sparkleSeconds * (0.8 + 0.4 * random(`sp-c${i}`));
      const p = ((time + random(`sp-o${i}`) * cycle) % cycle) / cycle;
      const k = Math.floor((time + random(`sp-o${i}`) * cycle) / cycle); // new spot each cycle
      const a = random(`sp-a${i}-${k}`) * Math.PI * 2;
      const r = 0.55 + 0.45 * random(`sp-r${i}-${k}`);
      const sx = x + Math.cos(a) * r * H * 0.32;
      const sy = LAYOUT.feetY - H * 0.55 + y + Math.sin(a) * r * H * 0.5;
      const s = Math.sin(p * Math.PI); // 0 -> 1 -> 0
      const size = 14 + 14 * random(`sp-s${i}`);
      const color = i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#7FF0E2' : C.teal;
      return (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="-10 -10 20 20"
          style={{
            position: 'absolute',
            left: sx - size / 2,
            top: sy - size / 2,
            opacity: s * opacity,
            transform: `scale(${0.4 + 0.6 * s}) rotate(${p * 90}deg)`,
            filter: `drop-shadow(0 0 4px ${C.teal}) drop-shadow(0 0 8px ${C.teal})`,
            overflow: 'visible',
          }}
        >
          <path d="M 0 -10 Q 1.2 -1.2 10 0 Q 1.2 1.2 0 10 Q -1.2 1.2 -10 0 Q -1.2 -1.2 0 -10 Z" fill={color} />
        </svg>
      );
    })}
  </>
);
