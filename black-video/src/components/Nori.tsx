import React, {useMemo} from 'react';
import {Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {LAYOUT, NORI_GLOW, Pose} from '../script';
import {C} from '../theme';
import {Timeline, characterX, glowAt, poseSegments} from '../timeline';
import {NoriSvg} from './NoriSvg';

const H = LAYOUT.characterHeight;
const W_SVG = Math.round((H * 300) / 400);
const BOX_W = 700; // wide enough for any PNG pose

/** Which PNG to use for a pose (falls back to idle.png), or null to draw the vector Nori. */
export const pngFor = (pose: Pose, files: string[]): string | null => {
  if (files.includes(`nori/${pose}.png`)) return `nori/${pose}.png`;
  if (files.includes('nori/idle.png')) return 'nori/idle.png';
  return null;
};

const PoseImage: React.FC<{pose: Pose; files: string[]; walkPhase: number; blink: number; uid: string}> = ({
  pose, files, walkPhase, blink, uid,
}) => {
  const png = pngFor(pose, files);
  if (png) {
    return <Img src={staticFile(png)} style={{height: H, width: 'auto', display: 'block'}} />;
  }
  return (
    <div style={{width: W_SVG, height: H}}>
      <NoriSvg pose={pose} walkPhase={walkPhase} blink={blink} uid={uid} />
    </div>
  );
};

export const Nori: React.FC<{tl: Timeline; files: string[]}> = ({tl, files}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const segs = useMemo(() => poseSegments(tl), [tl]);

  let idx = 0;
  segs.forEach((s, i) => {
    if (frame >= s.from) idx = i;
  });
  const seg = segs[idx];
  const prev = idx > 0 ? segs[idx - 1] : null;
  const t = frame - seg.from;
  const fade = prev ? Math.min(1, t / 6) : 1;

  // two poses that use the same PNG (e.g. both fall back to idle.png) need no crossfade
  const samePicture =
    !!prev && pngFor(prev.pose, files) !== null && pngFor(prev.pose, files) === pngFor(seg.pose, files);

  const x = characterX(tl, frame);
  const time = frame / fps;

  // always alive: breathing + bob
  const breathe = 1 + 0.0075 * (1 - Math.cos((2 * Math.PI * time) / 2.8));
  let y = 4 * Math.sin((2 * Math.PI * time) / 3);

  // intro: already centre stage at frame 0, soft fade + small pop (0.9 -> 1.0)
  const intro = spring({frame, fps, durationInFrames: LAYOUT.introFrames, config: {damping: 14, stiffness: 160}});
  const introScale = interpolate(intro, [0, 1], [0.9, 1]);
  const introOpacity = interpolate(frame, [0, LAYOUT.introFrames], [0.5, 1], {extrapolateRight: 'clamp'});

  // pose change squash
  const squash = prev ? interpolate(spring({frame: t, fps, config: {damping: 12, stiffness: 180}}), [0, 1], [0.96, 1]) : 1;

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

  // sad: sink and darken (eased in/out)
  const sadNow = seg.pose === 'sad' ? Math.min(1, t / 8) : prev?.pose === 'sad' ? Math.max(0, 1 - t / 8) : 0;
  y += 10 * sadNow;
  const brightness = 1 - 0.15 * sadNow;

  const glow = glowAt(tl, frame);

  // always-on glow: pulsing aura + glowing outline + sparkles
  const pulse = 0.5 + 0.5 * Math.sin((2 * Math.PI * time) / NORI_GLOW.auraPulseSeconds);
  const aura = Math.max(glow, NORI_GLOW.aura * (0.75 + 0.25 * pulse)) * introOpacity;
  const rimA = Math.min(1, (0.75 + 0.25 * pulse) * NORI_GLOW.rim);
  const rim = NORI_GLOW.rim > 0
    ? `drop-shadow(0 0 6px rgba(160,255,240,${rimA.toFixed(3)})) drop-shadow(0 0 18px rgba(61,214,196,${rimA.toFixed(3)})) drop-shadow(0 0 45px rgba(61,214,196,${(rimA * 0.6).toFixed(3)}))`
    : '';
  const filters = [rim, brightness < 1 ? `brightness(${brightness})` : ''].filter(Boolean).join(' ');
  const walkPhase = (time * 2) % 1;
  const blinkCycle = frame % 100;
  const blink = blinkCycle < 4 ? Math.sin((blinkCycle / 4) * Math.PI) : 0;

  const layer = (pose: Pose, mirror: boolean, opacity: number, key: string) => (
    <div
      key={key}
      style={{
        position: 'absolute',
        left: 0,
        bottom: 0,
        width: BOX_W,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-end',
        opacity,
        transform: mirror ? 'scaleX(-1)' : undefined,
      }}
    >
      <PoseImage pose={pose} files={files} walkPhase={walkPhase} blink={blink} uid={key} />
    </div>
  );

  return (
    <>
      {aura > 0 && (
        <div
          style={{
            position: 'absolute',
            left: x - 380,
            top: LAYOUT.feetY - H / 2 - 380,
            width: 760,
            height: 760,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${C.teal} 0%, rgba(61,214,196,0.35) 30%, rgba(61,214,196,0) 68%)`,
            opacity: aura,
          }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          left: x - BOX_W / 2,
          top: LAYOUT.feetY - H,
          width: BOX_W,
          height: H,
          transform: `translateY(${y}px) scale(${squash * introScale}) scaleY(${breathe})`,
          opacity: introOpacity,
          transformOrigin: '50% 100%',
          filter: filters || undefined,
        }}
      >
        {/* old pose stays solid underneath while the new one fades in on top (no see-through moment) */}
        {prev && fade < 1 && !samePicture && layer(prev.pose, prev.mirror, 1, `nori-prev-${idx}`)}
        {layer(seg.pose, seg.mirror, samePicture ? 1 : fade, `nori-${idx}`)}
      </div>
      <Sparkles x={x} y={y} time={time} opacity={introOpacity} />
    </>
  );
};

/** Little 4-point stars that twinkle around Nori and follow him. */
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
