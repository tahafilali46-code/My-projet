import React, {useMemo} from 'react';
import {Img, random, staticFile, useCurrentFrame} from 'remotion';
import {LAYOUT, NORI_GLOW, Pose} from '../script';
import {BLUE_GLOW} from '../blueScript';
import {C} from '../theme';
import {RIG} from '../rig.generated';
import {H, K, NoriInput, NoriState, RW, makeNoriRig} from '../rig/noriRig';
import {NoriSvg} from './NoriSvg';

const W_SVG = Math.round((H * 300) / 400);
const BOX_W = 700; // wide enough for any whole-pose PNG

/** Which PNG to use for a pose (falls back to idle.png), or null to draw the vector Nori. */
export const pngFor = (pose: string, files: string[]): string | null => {
  if (files.includes(`nori/${pose}.png`)) return `nori/${pose}.png`;
  if (files.includes('nori/idle.png')) return 'nori/idle.png';
  return null;
};
const hasRig = (files: string[]) => files.includes('nori/rig/body.png');

/** Build the rig once per input (call inside useMemo). */
export const useNoriRig = (input: NoriInput) => useMemo(() => makeNoriRig(input), [input]);

/** glow: 'strong' = layered teal glow (Black video); 'soft' = two-layer breathing glow + rim light that
 *  dims when sad and brightens when happy (Blue video). sparkles = little twinkling stars around him. */
export const Nori: React.FC<{input: NoriInput; files: string[]; glow?: 'strong' | 'soft'; sparkles?: boolean}> = ({
  input, files, glow: glowMode = 'strong', sparkles = true,
}) => {
  const frame = useCurrentFrame();
  const rig = useNoriRig(input);
  const s = rig.stateAt(frame);
  const time = frame / input.fps;
  const useRig = hasRig(files);

  let glow = '';
  if (glowMode === 'soft') {
    const breathe = 1 + BLUE_GLOW.breathAmount * Math.sin((2 * Math.PI * time) / BLUE_GLOW.breathSeconds);
    const sadK = Math.max(0, Math.min(1, (1 - s.bright) / 0.15)); // sad gestures dim the glow to 50 %
    const happy = s.pose === 'happyJump' || s.pose === 'happy' || s.pose === 'wave';
    const mood = (1 - (1 - BLUE_GLOW.sad) * sadK) * (happy ? BLUE_GLOW.happy : 1);
    const k = breathe * mood;
    glow = `drop-shadow(0 0 1.5px rgba(200,255,245,${Math.min(1, 0.7 * k).toFixed(3)})) drop-shadow(0 0 18px rgba(61,214,196,${Math.min(1, 0.55 * k).toFixed(3)})) drop-shadow(0 0 45px rgba(61,214,196,${Math.min(1, 0.3 * k).toFixed(3)}))`;
  } else {
    const gp = NORI_GLOW.strength * (0.85 + 0.15 * Math.sin((2 * Math.PI * time) / NORI_GLOW.pulseSeconds));
    glow = gp > 0
      ? `drop-shadow(0 0 6px rgba(170,255,240,${(0.85 * gp).toFixed(3)})) drop-shadow(0 0 22px rgba(61,214,196,${(0.75 * gp).toFixed(3)})) drop-shadow(0 0 55px rgba(61,214,196,${(0.5 * gp).toFixed(3)}))`
      : '';
  }
  const filters = [glow, s.bright < 1 ? `brightness(${s.bright.toFixed(3)})` : ''].filter(Boolean).join(' ');
  const flip = Math.abs(s.flipX) < 0.02 ? 0.02 * Math.sign(s.flipX || 1) : s.flipX;

  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: s.x - (useRig ? RW : BOX_W) / 2,
          top: LAYOUT.feetY - H,
          width: useRig ? RW : BOX_W,
          height: H,
          transform: `translateY(${s.y}px) rotate(${s.lean}deg) scale(${s.scale}) scaleX(${flip}) scaleY(${s.breathe})`,
          opacity: s.opacity,
          transformOrigin: '50% 100%',
          filter: filters,
        }}
      >
        {useRig ? <RigLayers s={s} /> : <PoseImage pose={s.pose} files={files} walkPhase={(time * 2) % 1} blink={s.lid} uid="nori" />}
      </div>
      {sparkles && <Sparkles x={s.x} y={s.y} time={time} opacity={s.opacity} />}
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

const headFile = (pose: string | null) =>
  pose && (RIG.expressions as readonly string[]).includes(pose === 'happyJump' ? 'happy' : pose)
    ? `nori/rig/head_${pose === 'happyJump' ? 'happy' : pose}.png`
    : 'nori/rig/head.png';

const RigLayers: React.FC<{s: NoriState}> = ({s}) => {
  const cur = headFile(s.pose);
  const old = headFile(s.prevPose);
  const faceFade = cur !== old ? Math.min(1, s.t / 8) : 1;
  const P = RIG.pivots;
  const lidStyle = (side: 'left' | 'right'): React.CSSProperties => {
    const e = RIG.eyes[side];
    return {
      position: 'absolute', left: 0, top: 0, width: RW, height: H,
      transformOrigin: `${e.cx * K}px ${(e.cy - e.ry) * K}px`,
      transform: `scaleY(${s.lid})`,
      opacity: s.lid > 0.02 ? 1 : 0,
    };
  };
  return (
    <>
      <div style={layerStyle(P.neck, `translateY(${s.headY}px) rotate(${s.head}deg) scaleX(${s.headFlip})`)}>
        {faceFade < 1 && <Img src={staticFile(old)} style={{position: 'absolute', width: RW, height: H}} />}
        <Img src={staticFile(cur)} style={{position: 'absolute', width: RW, height: H, opacity: faceFade}} />
        <Img src={staticFile('nori/rig/eyelid_left.png')} style={lidStyle('left')} />
        <Img src={staticFile('nori/rig/eyelid_right.png')} style={lidStyle('right')} />
      </div>
      <Img src={staticFile('nori/rig/body.png')} style={layerStyle(P.feet, 'none')} />
      {/* upper arms go under the scarf (hides the shoulder joint) */}
      <Img src={staticFile('nori/rig/arm_left_upper.png')} style={layerStyle(P.armLeft, `rotate(${s.uL}deg)`)} />
      <Img src={staticFile('nori/rig/arm_right_upper.png')} style={layerStyle(P.armRight, `rotate(${s.uR}deg)`)} />
      <Img src={staticFile('nori/rig/scarf.png')} style={layerStyle(P.feet, 'none')} />
      {/* forearms + hands (with the round elbow cap) ride on the upper arm and bend at the elbow */}
      <div style={layerStyle(P.armLeft, `rotate(${s.uL}deg)`)}>
        <Img src={staticFile('nori/rig/arm_left_fore.png')} style={layerStyle(P.elbowLeft, `rotate(${s.fL}deg) scale(${s.fsL})`)} />
      </div>
      <div style={layerStyle(P.armRight, `rotate(${s.uR}deg)`)}>
        <Img src={staticFile('nori/rig/arm_right_fore.png')} style={layerStyle(P.elbowRight, `rotate(${s.fR}deg) scale(${s.fsR})`)} />
      </div>
    </>
  );
};

// ---------------- fallback (no rig) ----------------

const PoseImage: React.FC<{pose: string; files: string[]; walkPhase: number; blink: number; uid: string}> = ({
  pose, files, walkPhase, blink, uid,
}) => {
  const png = pngFor(pose, files);
  return (
    <div style={{position: 'absolute', left: 0, bottom: 0, width: BOX_W, display: 'flex', justifyContent: 'center', alignItems: 'flex-end'}}>
      {png ? (
        <Img src={staticFile(png)} style={{height: H, width: 'auto', display: 'block'}} />
      ) : (
        <div style={{width: W_SVG, height: H}}>
          <NoriSvg pose={pose as Pose} walkPhase={walkPhase} blink={blink} uid={uid} />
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
