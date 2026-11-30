import React, {useMemo} from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {LAYOUT, Pose} from '../script';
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
      {glow > 0 && (
        <div
          style={{
            position: 'absolute',
            left: x - 380,
            top: LAYOUT.feetY - H / 2 - 380,
            width: 760,
            height: 760,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${C.teal} 0%, rgba(61,214,196,0.35) 30%, rgba(61,214,196,0) 68%)`,
            opacity: glow,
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
          filter: brightness < 1 ? `brightness(${brightness})` : undefined,
        }}
      >
        {/* old pose stays solid underneath while the new one fades in on top (no see-through moment) */}
        {prev && fade < 1 && !samePicture && layer(prev.pose, prev.mirror, 1, `nori-prev-${idx}`)}
        {layer(seg.pose, seg.mirror, samePicture ? 1 : fade, `nori-${idx}`)}
      </div>
    </>
  );
};
