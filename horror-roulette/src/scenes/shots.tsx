/**
 * Story shots. Each shot is a self-contained cinematic beat; the episode JSON picks shots by name and
 * the timeline gives each one its duration + the narration line's start/end (seconds, shot-relative).
 * Shots are written generically against `ep.nightmare` / `ep.savior`, so a new episode can reuse them
 * or register new ones in SHOTS.
 */
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {ShotProps} from '../types';
import {BLUE, H, RED, W, clamp, ease, hit, lerp, noise1, rand} from '../lib';
import {Embers, Fade, Flash, Fog, Shake, Snow, Vignette, useT} from '../components/fx';
import {AlarmClock, CrowBurst, CrowOrbit, GrabHand, HumanSilhouette, Pine, SharinganEye, Susanoo, TotsukaBlade, ViewerArm} from '../components/shapes';
import {BloodWorld, CharacterArt, DOOR, EyeGlow, Forest, Interior} from '../components/world';
import {BigText} from '../components/text';
import {WendigoScene} from '../three/Stage';
import {ItachiRig} from '../three/ItachiRig';

/** screen x (px) of a world x for the wide forest camera (dist 9, fov 40) */
const WIDE = {pos: [0, 2.3, 9] as [number, number, number], target: [0, 2.3, 0] as [number, number, number], fov: 40};
const wideX = (x: number) => 540 + (x / (2 * 9 * Math.tan((20 * Math.PI) / 180) * (1080 / 1920))) * 1080;
const HEAD_CAM = (t: number, d: number) => ({pos: [0, 2.55, lerp(t, 0, d, 3.4, 3.0)] as [number, number, number], target: [0, 2.45, 1.0] as [number, number, number], fov: 34});

type Shot = React.FC<ShotProps>;
const fadeIn = (t: number, d = 0.35) => 1 - clamp(t / d);
const walkBob = (t: number, amp = 10) => Math.sin(t * Math.PI * 2 * 1.6) * amp;

const WENDIGO_RIM = 'rgba(255,40,25,0.7)';
const ITACHI_RIM = 'rgba(60,140,255,0.9)';
/** predator-vision grade used for the Wendigo's point of view */
const POV: React.CSSProperties = {filter: 'grayscale(1) sepia(1) hue-rotate(-50deg) saturate(5) brightness(0.75) contrast(1.3)'};

/* ============================================================ SCENE 05 — THE ABANDONED CABIN */
const Clock: Shot = ({dur}) => {
  const t = useT();
  const z = lerp(t, 0, dur, 1, 1.12);
  const flick = 0.85 + 0.15 * Math.sin(t * 50) * (rand(Math.floor(t * 8)) > 0.8 ? 1 : 0);
  return (
    <AbsoluteFill style={{background: '#030304'}}>
      <AbsoluteFill style={{transform: `scale(${z})`}}>
        <Img src={staticFile('backgrounds/interior_door.png')} style={{width: W, height: H, filter: 'blur(14px) brightness(0.35)'}} />
        <Img src={staticFile('backgrounds/table.png')} style={{position: 'absolute', top: 1100, width: W, height: 820, filter: 'brightness(0.55)'}} />
        <AbsoluteFill style={{background: 'radial-gradient(ellipse 45% 18% at 50% 60%, rgba(255,0,0,0.35), rgba(0,0,0,0) 80%)', mixBlendMode: 'screen'}} />
        <div style={{position: 'absolute', left: 150, top: 790, width: 780, height: 390}}>
          <AlarmClock blink={Math.floor(t * 2) % 2 === 0} flicker={flick} />
        </div>
      </AbsoluteFill>
      <Vignette strength={0.95} />
      <Fade v={fadeIn(t, 0.6)} />
    </AbsoluteFill>
  );
};

const ExteriorApproach: Shot = ({dur}) => {
  const t = useT();
  return (
    <AbsoluteFill>
      <Forest push={lerp(t, 0, dur, 0, 0.42, ease.inOut)} bob={5} pan={lerp(t, 0, dur, 40, 0)} />
      <Vignette strength={0.8} />
      <Fade v={fadeIn(t, 0.25)} />
    </AbsoluteFill>
  );
};

const DoorKnock: Shot = ({dur, lineEnd}) => {
  const t = useT();
  const k0 = lineEnd + 0.25;
  const knocks = [k0, k0 + 0.62, k0 + 1.24];
  const jolt = knocks.reduce((a, k) => a + hit(t, k, 14), 0);
  return (
    <Shake amount={jolt * 10}>
      <Interior zoom={lerp(t, 0, dur, 1.0, 1.08) + jolt * 0.015} focusY={1050} dark={0.15}>
        {knocks.map((k, i) =>
          t > k ? (
            <AbsoluteFill key={i}>
              {Array.from({length: 10}).map((_, j) => {
                const lt = t - k;
                return (
                  <div
                    key={j}
                    style={{
                      position: 'absolute',
                      left: DOOR.x0 + rand(j, i) * (DOOR.x1 - DOOR.x0),
                      top: DOOR.y0 + lt * lt * 600 + rand(j, i + 9) * 30,
                      width: 3,
                      height: 3,
                      background: 'rgba(200,210,230,0.7)',
                      opacity: clamp(1.5 - lt),
                    }}
                  />
                );
              })}
            </AbsoluteFill>
          ) : null,
        )}
      </Interior>
      <Vignette strength={0.9} />
    </Shake>
  );
};

const DoorApproach: Shot = ({dur}) => {
  const t = useT();
  return (
    <AbsoluteFill style={{transform: `translateY(${walkBob(t, 8)}px)`}}>
      <Interior zoom={lerp(t, 0, dur, 1.08, 1.3)} focusY={1050} feet={lerp(t, 0.2, 0.8, 0, 1)} dark={0.15} />
      <Vignette strength={0.9} />
    </AbsoluteFill>
  );
};

const DoorApproachClose: Shot = ({dur}) => {
  const t = useT();
  const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.85)), 12);
  return (
    <AbsoluteFill style={{transform: `translateY(${walkBob(t, 6)}px)`}}>
      <Interior zoom={lerp(t, 0, dur, 1.3, 1.65, ease.inOut)} focusX={700} focusY={1060} feet={1} dark={0.18} />
      <Vignette strength={0.9 + beat * 0.1} color={`${Math.round(beat * 60)},0,0`} />
    </AbsoluteFill>
  );
};

/* ============================================================ SCENE 06 — ITACHI APPEARS */
const HandReach: Shot = ({dur}) => {
  const t = useT();
  return (
    <AbsoluteFill>
      <Interior zoom={1.65} focusX={700} focusY={1060} feet={1} dark={0.2} />
      <ViewerArm reach={lerp(t, 0, dur, 0.1, 0.92, ease.out)} tremble={3} />
      <Vignette strength={0.9} />
    </AbsoluteFill>
  );
};

const WristGrab: Shot = () => {
  const t = useT();
  const p = lerp(t, 0, 0.16, 0, 1, ease.expo);
  return (
    <Shake amount={hit(t, 0.12, 5) * 26}>
      <Interior zoom={1.65 + hit(t, 0.12, 4) * 0.05} focusX={700} focusY={1060} feet={1} dark={0.25} />
      <ViewerArm reach={0.92} tremble={1} />
      <GrabHand p={p} />
      <Flash v={hit(t, 0.12, 9) * 0.35} color="#9cc4ff" blend="screen" />
      <Vignette strength={0.95} />
    </Shake>
  );
};

const ItachiShadow: Shot = ({ep, dur}) => {
  const t = useT();
  const z = lerp(t, 0, dur, 1, 1.08);
  return (
    <AbsoluteFill style={{background: '#010103'}}>
      <AbsoluteFill style={{transform: `translateX(${lerp(t, 0, 0.35, 160, 0, ease.out)}px)`}}>
        <ItachiRig c={ep.savior} width={1250} left={-140} top={260} zoom={z} pose={{t, headTilt: lerp(t, 0, 1.2, 0.06, 0, ease.out), glow: lerp(t, 0.3, 0.7, 0, 0.9), arm: lerp(t, 0, dur, -0.1, 0.12)}} style={{filter: `brightness(${lerp(t, 0, 0.8, 0.15, 0.62)})`}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(40,110,255,0.25), rgba(0,0,0,0) 40%)', mixBlendMode: 'screen'}} />
      <CrowBurst x={760} y={600} at={0.05} count={3} spread={700} seed={4} />
      <Vignette strength={0.95} />
    </AbsoluteFill>
  );
};

const SharinganClose: Shot = ({dur}) => {
  const t = useT();
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', left: -60, top: 300, width: 1200, height: 1200, transform: `scale(${lerp(t, 0, dur, 1, 1.12)})`}}>
        <SharinganEye spin={t * 60 + lerp(t, 0, 0.5, -180, 0, ease.out)} open={lerp(t, 0, 0.35, 0.15, 1, ease.out)} glow={0.8 + 0.2 * Math.sin(t * 6)} />
      </div>
      <Flash v={hit(t, 0.05, 6) * 0.4} color="#ff2020" blend="screen" />
      <Vignette strength={0.95} />
    </AbsoluteFill>
  );
};

const ItachiFace: Shot = ({ep, dur}) => {
  const t = useT();
  const w = 2300;
  const fx = ep.savior.focus.x * w;
  const fy = ep.savior.focus.y * w * (1152 / 936);
  const left = 540 - fx;
  const top = 620 - fy;
  const z = lerp(t, 0, dur, 1, 1.07);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ItachiRig c={ep.savior} width={w} left={left} top={top} zoom={z} pose={{t, headTilt: lerp(t, 0, dur, -0.04, 0.02), headX: lerp(t, 0, dur, -6, 4), blinkAt: [0.9], glow: 0.55 + 0.1 * Math.sin(t * 4), wind: 0.6}} style={{filter: 'brightness(0.72) contrast(1.1)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(270deg, rgba(40,110,255,0.35), rgba(0,0,0,0) 45%)', mixBlendMode: 'screen'}} />
      <Vignette strength={0.95} />
    </AbsoluteFill>
  );
};

const DoorSilent: Shot = ({dur, lineEnd}) => {
  const t = useT();
  const stop = lineEnd - 0.5;
  const sc = lineEnd + 0.3; // claws scratching
  const scratching = t > sc && t < sc + 3 ? Math.abs(noise1(t * 30, 3)) : 0;
  return (
    <Shake amount={scratching * 3}>
      <Interior zoom={lerp(t, 0, dur, 1.35, 1.5)} focusX={600} focusY={1050} feet={t < stop ? 1 : lerp(t, stop, stop + 0.1, 1, 0)} dark={0.25 + scratching * 0.1} />
      <Vignette strength={0.95} />
    </Shake>
  );
};

const ItachiFront: Shot = ({ep, dur}) => {
  const t = useT();
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{filter: 'blur(10px)'}}>
        <Interior zoom={1.2} dark={0.45} />
      </AbsoluteFill>
      <AbsoluteFill style={{transform: `translateX(${lerp(t, 0, 0.5, -260, 0, ease.out)}px)`}}>
        <ItachiRig c={ep.savior} width={1350} left={-135} top={300} zoom={lerp(t, 0, dur, 1, 1.05)} pose={{t, arm: lerp(t, 0.4, 1.4, -0.15, 0.2, ease.inOut), reach: lerp(t, 0.4, 1.4, 0, 1, ease.inOut), blinkAt: [2.2], glow: 0.35}} style={{filter: 'brightness(0.8)'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 60% 50% at 50% 40%, rgba(40,120,255,0.18), rgba(0,0,0,0) 70%)', mixBlendMode: 'screen'}} />
      <Vignette strength={0.9} />
    </AbsoluteFill>
  );
};

/* ============================================================ SCENE 07 — THE WENDIGO ATTACKS */
const DoorShatter: Shot = ({ep, dur}) => {
  const t = useT();
  const cols = 5;
  const rows = 8;
  const dw = (DOOR.x1 - DOOR.x0) / cols;
  const dh = (DOOR.y1 - DOOR.y0) / rows;
  const pieces = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const vx = (c - cols / 2 + 0.5) * 260 + (rand(i, 1) - 0.5) * 300;
      const vy = (r - rows / 2 + 0.5) * 160 + (rand(i, 2) - 0.5) * 300;
      const k = t;
      const s = 1 + k * (1.5 + rand(i, 3) * 3);
      pieces.push(
        <div
          key={i}
          style={{
            position: 'absolute',
            left: DOOR.x0 + c * dw + vx * k * 1.6,
            top: DOOR.y0 + r * dh + vy * k * 1.6 + k * k * 500,
            width: dw,
            height: dh,
            backgroundImage: `url(${staticFile('backgrounds/door.png')})`,
            backgroundSize: `${DOOR.x1 - DOOR.x0}px ${DOOR.y1 - DOOR.y0}px`,
            backgroundPosition: `${-c * dw}px ${-r * dh}px`,
            transform: `scale(${s}) rotate(${(rand(i, 4) - 0.5) * 720 * k}deg)`,
            opacity: clamp(1.4 - k),
            filter: `brightness(0.6) blur(${k * 3}px)`,
          }}
        />,
      );
    }
  return (
    <Shake amount={hit(t, 0, 3) * 45}>
      <Interior
        zoom={1.1 + hit(t, 0, 2) * 0.08}
        doorGone
        dark={0.1}
        behindDoor={
          <div style={{position: 'absolute', left: -DOOR.x0, top: -DOOR.y0, width: W, height: H, opacity: lerp(t, 0.3, dur, 0, 1)}}>
            <WendigoScene cam={{pos: [0, 1.9, 7.5], target: [0, 1.75, 0], fov: 40}} actor={{action: 'stalk', t, pos: [0, 0, lerp(t, 0, dur, -3, -1)], eyeGlow: 1.2}} light="red" style={{filter: 'brightness(0.55)'}} />
          </div>
        }
      >
        {pieces}
      </Interior>
      <Snow count={60} rush={1.2} seed={5} />
      <Flash v={hit(t, 0, 7) * 0.9} />
      <AbsoluteFill style={{background: 'rgba(255,0,0,0.12)', mixBlendMode: 'overlay'}} />
      <Vignette strength={0.85} />
    </Shake>
  );
};

const WendigoEnters: Shot = ({ep, dur}) => {
  const t = useT();
  const steps = [0.2, 0.62, 1.04, 1.46];
  const jolt = steps.reduce((a, s) => a + hit(t, s, 10), 0);
  const z = lerp(t, 0, dur, 0.95, 1.55, ease.in);
  return (
    <Shake amount={jolt * 12 + hit(t, 0, 3) * 10}>
      <Interior zoom={1.1 + jolt * 0.01} doorGone dark={0.25} />
      <WendigoScene
        cam={{pos: [0, 1.75, 5.2], target: [0, 1.95, 0], fov: 44}}
        actor={{action: 'walk', t, pos: [0, 0, lerp(t, 0, dur, -2.6, 1.3 * z - 1.2)], eyeGlow: 1}}
        light="red"
      />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 70% 50% at 50% 40%, rgba(255,20,10,0.25), rgba(0,0,0,0) 70%)', mixBlendMode: 'screen'}} />
      <Vignette strength={0.85} />
    </Shake>
  );
};

const EyeContact: Shot = ({ep, dur}) => {
  const t = useT();
  const cut = dur / 3;
  const w = 2600;
  const c = ep.nightmare;
  const left = 540 - c.focus.x * w;
  const top = 860 - c.focus.y * w * (1184 / 936);
  if (t < cut) {
    return (
      <AbsoluteFill style={{background: '#000'}}>
        <WendigoScene cam={HEAD_CAM(t, cut)} actor={{action: 'idle', t: t + 3, eyeGlow: 1.4}} light="reveal" />
        <Vignette strength={0.9} />
      </AbsoluteFill>
    );
  }
  const lt = t - cut;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <div style={{position: 'absolute', left: -240, top: 220, width: 1560, height: 1560, transform: `scale(${lerp(lt, 0, dur - cut, 1, 1.25)})`}}>
        <SharinganEye spin={lt * 220} glow={1} />
      </div>
      <Flash v={hit(lt, 0, 8) * 0.5} color="#ff0000" blend="screen" />
      <Vignette strength={0.9} />
    </AbsoluteFill>
  );
};

/** Wendigo point-of-view: red predator vision of a corner with "you" standing in it. */
const PovRoom: React.FC<{t: number; dur: number; x: number; push: number; dissolve?: number; side?: 'left' | 'right'; children?: React.ReactNode}> = ({
  t,
  x,
  push,
  dissolve = 0,
  side = 'left',
  children,
}) => (
  <AbsoluteFill>
    <AbsoluteFill style={{...POV, transformOrigin: `${x}px 1050px`, transform: `scale(${1 + push}) translateY(${walkBob(t, 6)}px)`, filter: `${POV.filter} blur(${push * 4}px)`}}>
      <Interior zoom={1.35} focusX={side === 'left' ? 120 : 960} focusY={1000} doorGone={side === 'right'} />
      <div style={{position: 'absolute', left: x - 170, top: 590 + noise1(t * 2, 4) * 6}}>
        <HumanSilhouette height={940} dissolve={dissolve} glow="rgba(140,180,255,0.7)" />
      </div>
    </AbsoluteFill>
    {children}
    <AbsoluteFill style={{background: `radial-gradient(ellipse 60% 50% at 50% 50%, rgba(0,0,0,0) 40%, rgba(40,0,0,0.95) 100%)`}} />
  </AbsoluteFill>
);

const SilhouetteCorner: Shot = ({dur}) => {
  const t = useT();
  return <PovRoom t={t} dur={dur} x={330} push={lerp(t, 0, dur, 0, 0.12)} />;
};
const Lunge: Shot = ({dur}) => {
  const t = useT();
  return (
    <Shake amount={lerp(t, 0, dur, 4, 22)}>
      <PovRoom t={t} dur={dur} x={330} push={lerp(t, 0, dur, 0.12, 1.4, ease.in)} />
    </Shake>
  );
};
const CrowBurstShot: React.FC<ShotProps & {x: number; side: 'left' | 'right'; count: number; seed: number}> = ({dur, x, side, count, seed}) => {
  const t = useT();
  return (
    <Shake amount={hit(t, 0, 3) * 24}>
      <PovRoom t={t} dur={dur} x={x} side={side} push={1.4} dissolve={lerp(t, 0, 0.35, 0, 1)}>
        <CrowBurst x={540} y={900} at={0} count={count} spread={1100} seed={seed} towardCamera={1.4} rim="rgba(255,120,110,0.55)" />
      </PovRoom>
      <Flash v={hit(t, 0, 9) * 0.5} color="#9ab8ff" blend="screen" />
    </Shake>
  );
};
const CrowBurst1: Shot = (p) => <CrowBurstShot {...p} x={330} side="left" count={30} seed={7} />;
const SilhouetteAgain: Shot = ({dur}) => {
  const t = useT();
  return <PovRoom t={t} dur={dur} x={720} side="right" push={lerp(t, 0, dur, 0, 0.1)} />;
};
const Lunge2: Shot = ({dur}) => {
  const t = useT();
  return (
    <Shake amount={lerp(t, 0, dur, 6, 26)}>
      <PovRoom t={t} dur={dur} x={720} side="right" push={lerp(t, 0, dur, 0.1, 1.4, ease.in)} />
    </Shake>
  );
};
const CrowBurst2: Shot = (p) => <CrowBurstShot {...p} x={720} side="right" count={46} seed={11} />;

const WendigoTurns: Shot = ({ep, dur, lineStart}) => {
  const t = useT();
  const turnAt = lineStart + 0.9;
  const sx = t < turnAt ? 1 : lerp(t, turnAt, turnAt + 0.6, 1, -1, ease.inOut);
  const tilt = noise1(t * 1.4, 8) * 8 + Math.sin(t * 3) * 3;
  return (
    <AbsoluteFill>
      <Interior zoom={1.15} doorGone dark={0.35} />
      <AbsoluteFill style={{background: 'rgba(120,0,0,0.12)', mixBlendMode: 'multiply'}} />
      <WendigoScene
        cam={{pos: [0, 1.9, lerp(t, 0, dur, 5.4, 4.9)], target: [0, 1.75, 0], fov: 42, roll: tilt * 0.004}}
        actor={{action: 'confused', t, rotY: (sx - 1) * -0.6 + 0.35, eyeGlow: 1}}
        light="red"
      />
      <CrowOrbit cx={540} cy={700} rx={600} ry={160} count={5} seed={3} size={90} />
      <Vignette strength={0.9} />
    </AbsoluteFill>
  );
};

/* ============================================================ SCENE 08 — THE GENJUTSU REVEAL */
const IllusionRing: Shot = ({ep, dur}) => {
  const t = useT();
  const n = 6;
  const pops = Array.from({length: n}).map((_, i) => 0.5 + i * ((dur - 0.9) / n));
  const slash = Math.sin(t * 5) * 30;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 55%, #3a0000, #050000 70%)'}}>
      {Array.from({length: n}).map((_, i) => {
        const a = (i / n) * Math.PI * 2 + t * 0.35;
        const depth = (Math.sin(a) + 1) / 2;
        const x = 540 + Math.cos(a) * 430;
        const y = 760 + depth * 260;
        const h = 520 + depth * 380;
        const d = clamp((t - pops[i]) / 0.3);
        return (
          <div key={i} style={{position: 'absolute', left: x - h * 0.18, top: y, zIndex: depth > 0.5 ? 3 : 1, opacity: 0.85}}>
            <HumanSilhouette height={h} dissolve={d} glow="rgba(140,180,255,0.65)" />
          </div>
        );
      })}
      <div style={{position: 'absolute', inset: 0, zIndex: 2, transform: `translateX(${slash}px) rotate(${slash * 0.1}deg)`}}>
        <WendigoScene cam={{pos: [0, 2.1, 7.2], target: [0, 1.75, 0], fov: 40}} actor={{action: 'lunge', t, p: (t * 0.85) % 1, rotY: Math.sin(t * 1.7) * 0.9, eyeGlow: 1.1}} light="genjutsu" />
      </div>
      <div style={{position: 'absolute', inset: 0, zIndex: 4}}>
        {pops.map((p, i) => {
          const a = (i / n) * Math.PI * 2 + p * 0.35;
          const depth = (Math.sin(a) + 1) / 2;
          return <CrowBurst key={i} x={540 + Math.cos(a) * 430} y={1000 + depth * 260} at={p} count={10} spread={600} seed={20 + i} />;
        })}
      </div>
      <AbsoluteFill style={{zIndex: 5, background: `radial-gradient(ellipse 65% 55% at 50% 50%, rgba(0,0,0,0) 40%, rgba(60,0,0,${0.85 + 0.15 * Math.sin(t * 5)}) 100%)`}} />
    </AbsoluteFill>
  );
};

const EscapeRun: Shot = ({dur}) => {
  const t = useT();
  const bob = Math.sin(t * Math.PI * 2 * 2.9) * 16;
  const roll = Math.sin(t * Math.PI * 2 * 1.45) * 1.5;
  const speed = 1.2;
  const trees = Array.from({length: 22}).map((_, i) => {
    const z = ((rand(i, 1) * 6 - t * speed) % 6 + 6) % 6 + 0.25; // depth units
    const side = rand(i, 2) < 0.5 ? -1 : 1;
    const xw = side * (0.6 + rand(i, 3) * 2.2);
    const sx = 540 + (xw / z) * 420;
    const h = 1900 / z;
    const groundY = 1050 + 520 / z;
    return {z, sx, h, groundY, i};
  });
  trees.sort((a, b) => b.z - a.z);
  return (
    <AbsoluteFill style={{background: '#04060b', transform: `translateY(${bob}px) rotate(${roll}deg) scale(1.08)`}}>
      <Img src={staticFile('backgrounds/sky.png')} style={{position: 'absolute', width: W, height: H, filter: 'brightness(0.8)'}} />
      <Img src={staticFile('backgrounds/trees_far.png')} style={{position: 'absolute', left: -310, width: 1700}} />
      <div style={{position: 'absolute', left: 0, top: 1050, width: W, height: 900, background: 'linear-gradient(#26303f, #5d6b80)'}} />
      {trees.map(({z, sx, h, groundY, i}) => (
        <div key={i} style={{position: 'absolute', left: sx - h * 0.225, top: groundY - h, opacity: clamp((6 - z) / 1.5), filter: `blur(${z < 0.6 ? 6 : 0}px) brightness(${0.4 + 0.5 / z})`}}>
          <Pine h={h} color="#06080c" snow="rgba(150,165,190,0.55)" />
        </div>
      ))}
      <Fog y={900} height={500} opacity={0.3} speed={60} />
      <Snow count={90} rush={1.4} seed={9} />
      <Vignette strength={0.85} />
      <Fade v={fadeIn(t, 0.2)} />
    </AbsoluteFill>
  );
};

const FlashbackEyes: Shot = ({ep, dur}) => {
  const t = useT();
  const a = 1.25;
  const c = ep.nightmare;
  const w = 2400;
  const left = 540 - c.focus.x * w;
  const top = 860 - c.focus.y * w * (1184 / 936);
  const fb: React.CSSProperties = {filter: 'grayscale(1) contrast(1.3) brightness(0.8)'};
  const lt = t - a;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {t < a ? (
        <AbsoluteFill style={fb}>
          <WendigoScene cam={HEAD_CAM(a - t, a)} actor={{action: 'idle', t: t + 7, eyeGlow: 1.6}} light="reveal" />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{transformOrigin: '50% 47%', transform: `scale(${lerp(lt, 1.6, dur - a, 1, 5, ease.in)})`}}>
          <div style={{position: 'absolute', left: -240, top: 130, width: 1560, height: 1560}}>
            <SharinganEye spin={lt * 300} glow={1} />
          </div>
          {[0, 1, 2].map((i) => {
            const r = ((lt * 1.2 + i / 3) % 1) * 1400;
            return (
              <div
                key={i}
                style={{position: 'absolute', left: 540 - r / 2, top: 910 - r / 2, width: r, height: r, borderRadius: '50%', border: '6px solid rgba(255,20,20,0.6)', opacity: 1 - r / 1400}}
              />
            );
          })}
        </AbsoluteFill>
      )}
      <Flash v={hit(t, a, 6) * 0.8} color="#ff1010" blend="screen" />
      <Flash v={lerp(t, dur - 0.5, dur, 0, 1)} color="#b00000" />
      <BigText text="GENJUTSU" color="#fff" glow={BLUE} y={300} at={a + 1.0} size={150} />
      <Vignette strength={0.9} />
    </AbsoluteFill>
  );
};

const Tsukuyomi: Shot = ({ep, dur}) => {
  const t = useT();
  return (
    <Shake amount={hit(t, 0, 3) * 18}>
      <BloodWorld push={lerp(t, 0, dur, 0, 1)}>
        <div style={{position: 'absolute', inset: 0, opacity: 0.22, mixBlendMode: 'screen'}}>
          <ItachiRig c={ep.savior} width={1300} left={-110} top={-120} pose={{t, glow: 1, wind: 2}} style={{filter: 'grayscale(0.4) brightness(0.9)'}} />
        </div>
        {[180, 900].map((x, i) => (
          <div key={i} style={{position: 'absolute', left: x - 110, top: 930, opacity: 0.6}}>
            <HumanSilhouette height={560} glow="rgba(140,180,255,0.6)" />
          </div>
        ))}
        <AbsoluteFill style={{transformOrigin: '50% 75%', transform: `scale(${lerp(t, 0, dur, 1, 1.12)})`}}>
          <WendigoScene cam={{pos: [0, 2.6, 9], target: [0, 2.6, 0], fov: 40}} actor={{action: 'frozen', t, eyeGlow: 0.6}} light="genjutsu" style={{filter: 'brightness(0.6) saturate(0.6)'}} />
        </AbsoluteFill>
        <CrowOrbit cx={540} cy={1000} rx={520} ry={180} count={9} seed={5} size={100} />
      </BloodWorld>
      <Flash v={hit(t, 0, 4) * 0.7} color="#ff0000" />
      <Vignette strength={0.85} />
    </Shake>
  );
};

/* ============================================================ SCENE 09 — SUSANOO */
const Mangekyo: Shot = ({dur}) => {
  const t = useT();
  const morph = lerp(t, 0.55, 0.95, 0, 1, ease.inOut);
  return (
    <Shake amount={hit(t, 0.7, 3) * 22}>
      <AbsoluteFill style={{background: '#000'}}>
        <div style={{position: 'absolute', left: -240, top: 160, width: 1560, height: 1560, transform: `scale(${lerp(t, 0, dur, 1, 1.15)})`}}>
          <SharinganEye spin={t * (morph < 1 ? 600 : 90)} mk={morph} glow={1 + hit(t, 0.7, 2)} tear={lerp(t, 1.4, dur, 0, 1)} />
        </div>
        <Flash v={hit(t, 0.7, 5) * 0.8} color="#ff1a1a" blend="screen" />
        <Vignette strength={0.9} />
      </AbsoluteFill>
    </Shake>
  );
};

const SusanooRise: Shot = ({dur}) => {
  const t = useT();
  const rise = lerp(t, 0.2, dur - 0.5, 0, 1, ease.out);
  return (
    <Shake amount={4 + rise * 6}>
      <Forest
        push={lerp(t, 0, dur, 0.02, 0.1)}
        redLight={rise}
        behindCabin={
          <AbsoluteFill style={{transform: 'translateY(-160px)'}}>
            <Susanoo rise={rise} pulse={Math.sin(t * 4) * 0.5 + 0.5} />
          </AbsoluteFill>
        }
      >
        <Embers count={50} />
      </Forest>
      <Vignette strength={0.8} />
    </Shake>
  );
};

const TotsukaStrike: Shot = ({ep, dur, lineEnd}) => {
  const t = useT();
  const strike = lineEnd - 1.2;
  const run = Math.min(t, strike);
  const ax = lerp(run, 0, strike, 1.35, 0);
  const wx = wideX(ax) - 280;
  const bladeY = t < strike - 0.25 ? -2200 + lerp(t, 0, strike - 0.25, 0, 500) : lerp(t, strike - 0.25, strike, -1700, -620, ease.in);
  const pierced = t >= strike;
  return (
    <Shake amount={hit(t, strike, 3) * 45 + 4}>
      <Forest cabin={false} push={0.25} redLight={1} pan={lerp(t, 0, strike, 0, -60)}>
        <div style={{position: 'absolute', inset: 0, opacity: 0.55, transform: 'translate(-260px,-420px) scale(1.4)'}}>
          <Susanoo rise={1} />
        </div>
        <WendigoScene
          cam={WIDE}
          actor={pierced ? {action: 'pierced', t, p: (t - strike) / 0.6, pos: [0, 0, 0], rotY: -0.25, emissive: hit(t, strike, 3) * 1.5, eyeGlow: 1.5} : {action: 'run', t, pos: [ax, 0, 0], rotY: -1.0, eyeGlow: 1}}
          light="strike"
          flash={hit(t, strike, 4)}
        />
        <div style={{position: 'absolute', left: wx + 280 - 200, top: 980 + bladeY, transform: 'rotate(8deg)', transformOrigin: '50% 100%'}}>
          <TotsukaBlade len={lerp(t, 0, strike - 0.3, 0.3, 1)} />
        </div>
        <Embers count={50} />
      </Forest>
      <Flash v={hit(t, strike, 4)} color="#fff4e0" />
      <Vignette strength={0.8} />
    </Shake>
  );
};

const Sealing: Shot = ({ep, dur}) => {
  const t = useT();
  const col = 1.6; // collapse moment (matches the seal sfx)
  const p = lerp(t, 0, col, 0, 1, ease.in);
  return (
    <AbsoluteFill>
      <Forest cabin={false} push={0.25} redLight={lerp(t, 0, col + 0.6, 1, 0.15)} pan={-60}>
        {t < col && (
          <WendigoScene
            cam={WIDE}
            actor={{action: 'pierced', t, p: 1, pos: [0, 1.5 * p, 0], rotY: -0.25, spin: p * p * 14, scale: 1 - p * 0.97, emissive: 0.5 + p * 4, eyeGlow: 1.5}}
            light="strike"
            style={{filter: `brightness(${1 + p * 2}) blur(${p * 6}px)`}}
          />
        )}
        {Array.from({length: 40}).map((_, i) => {
          const a = rand(i, 3) * Math.PI * 2 + t * 4;
          const r = (1 - p) * (200 + rand(i, 4) * 500);
          return t < col ? (
            <div key={i} style={{position: 'absolute', left: 540 + Math.cos(a) * r, top: 1230 + Math.sin(a) * r * 0.7, width: 8, height: 8, borderRadius: '50%', background: '#ffd2b0', boxShadow: '0 0 16px 6px rgba(255,90,40,0.9)'}} />
          ) : null;
        })}
        {t >= col && (
          <div
            style={{
              position: 'absolute',
              left: 540 - 300,
              top: 1230 - 300,
              width: 600,
              height: 600,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(255,240,220,1) 0%, rgba(255,60,20,0.6) 30%, rgba(0,0,0,0) 70%)',
              transform: `scale(${lerp(t, col, col + 0.15, 0.2, 1.4) * lerp(t, col + 0.15, col + 0.9, 1, 0)})`,
            }}
          />
        )}
      </Forest>
      <Flash v={hit(t, col, 5) * 0.9} color="#fff" />
      <Vignette strength={0.8} />
    </AbsoluteFill>
  );
};

const SilentForest: Shot = ({dur}) => {
  const t = useT();
  return (
    <AbsoluteFill>
      <Forest push={lerp(t, 0, dur, 0.18, 0, ease.out)} snow />
      <AbsoluteFill style={{background: 'rgba(40,80,160,0.12)', mixBlendMode: 'overlay'}} />
      <Vignette strength={0.85} />
      <Fade v={lerp(t, 0, 0.6, 1, 0)} color="#fff" />
      <Fade v={lerp(t, dur - 0.5, dur, 0, 1)} />
    </AbsoluteFill>
  );
};

export const SHOTS: Record<string, Shot> = {
  clock: Clock,
  exterior_approach: ExteriorApproach,
  door_knock: DoorKnock,
  door_approach: DoorApproach,
  door_approach_close: DoorApproachClose,
  hand_reach: HandReach,
  wrist_grab: WristGrab,
  itachi_shadow: ItachiShadow,
  sharingan_close: SharinganClose,
  itachi_face: ItachiFace,
  door_silent: DoorSilent,
  itachi_front: ItachiFront,
  door_shatter: DoorShatter,
  wendigo_enters: WendigoEnters,
  eye_contact: EyeContact,
  silhouette_corner: SilhouetteCorner,
  lunge: Lunge,
  crow_burst: CrowBurst1,
  wendigo_turns: WendigoTurns,
  silhouette_again: SilhouetteAgain,
  lunge2: Lunge2,
  crow_burst2: CrowBurst2,
  illusion_ring: IllusionRing,
  escape_run: EscapeRun,
  flashback_eyes: FlashbackEyes,
  tsukuyomi: Tsukuyomi,
  mangekyo: Mangekyo,
  susanoo_rise: SusanooRise,
  totsuka_strike: TotsukaStrike,
  sealing: Sealing,
  silent_forest: SilentForest,
};

export {RED, BLUE, ITACHI_RIM, WENDIGO_RIM};
