import React from 'react';
import {fitText} from '@remotion/layout-utils';
import {Easing, interpolate, random, useCurrentFrame} from 'remotion';
import {H, W, type Scene} from '../lib/scene';

const clampOpts = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Safe text column (TikTok UI free) */
const useSafe = (scene: Scene) => {
  const s = scene.cfg.safe;
  const left = s.left + 10;
  const right = W - s.right - 10;
  return {left, right, width: right - left, cx: (left + right) / 2, top: s.top + 10, bottom: H - s.bottom - 10};
};

export const WaitText: React.FC<{scene: Scene; fontsReady: boolean}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {T, cfg, camera, machine} = scene;
  const safe = useSafe(scene);
  const from = T.spinEnd + 2;
  const to = T.creepStart + 6;
  if (frame < from || frame > to) return null;
  const cam = camera(frame);
  const winBottom = (machine.win.y + machine.win.h - cam.focus.y) * cam.z + cam.anchor.y;
  const size = 132;
  const top = Math.min(safe.bottom - size * 1.15, winBottom + 50);
  const age = frame - from;
  const appear = interpolate(age, [0, 1, 2, 3, 5], [0, 1, 0.2, 1, 1], clampOpts);
  const out = interpolate(frame, [to - 4, to], [1, 0], clampOpts);
  // heartbeat-synced scale pulse
  const beat = 1 + 0.06 * Math.max(0, Math.sin(age * 0.45)) ** 6;
  const jitter = (random(`wj-${frame}`) - 0.5) * 6;
  return (
    <div
      style={{
        position: 'absolute',
        left: safe.left,
        width: safe.width,
        top,
        textAlign: 'center',
        fontFamily: 'Anton',
        fontSize: size,
        lineHeight: 1.1,
        letterSpacing: 10,
        color: '#f4ece0',
        opacity: appear * out,
        transform: `translateX(${jitter}px) scale(${beat})`,
        textShadow: `0 0 30px ${cfg.look.red}, 0 0 60px rgba(255,0,0,0.6), 0 6px 0 #000`,
        WebkitTextStroke: '3px #000',
      }}
    >
      {cfg.texts.wait}
    </div>
  );
};

export const EndTitles: React.FC<{scene: Scene; fontsReady: boolean}> = ({scene, fontsReady}) => {
  const frame = useCurrentFrame();
  const {T, cfg, winner, subtitle} = scene;
  const safe = useSafe(scene);
  if (frame < T.stamp - 2) return null;
  const red = cfg.look.red;

  // ---- bottom dark gradient for legibility ---------------------------
  const shade = interpolate(frame, [T.stamp - 2, T.name + 6], [0, 1], clampOpts);

  // ---- stamp ---------------------------------------------------------
  const sAge = frame - T.stamp;
  const sScale = interpolate(sAge, [0, 5, 7, 9], [3.2, 0.92, 1.04, 1], {
    ...clampOpts,
    easing: Easing.in(Easing.quad),
  });
  const sOp = interpolate(sAge, [0, 2], [0, 1], clampOpts);
  const stampSize = fontsReady
    ? Math.min(175, fitText({text: cfg.texts.stamp, withinWidth: safe.width * 0.8, fontFamily: 'Anton', letterSpacing: '8px'}).fontSize)
    : 140;

  // ---- name ----------------------------------------------------------
  const name = (winner.displayName ?? winner.name).toUpperCase();
  const nameSize = fontsReady
    ? Math.min(400, fitText({text: name, withinWidth: safe.width, fontFamily: 'Anton', letterSpacing: '2px'}).fontSize)
    : 200;
  const nAge = frame - T.name;
  const nScale = interpolate(nAge, [0, 4, 7], [1.6, 0.97, 1], {...clampOpts, easing: Easing.out(Easing.cubic)});
  const glitch = nAge >= 0 && nAge < 10 ? random(`ng-${frame}`) > 0.45 : random(`ng-${frame}`) > 0.94;
  const gx = glitch ? (random(`ngx-${frame}`) - 0.5) * 30 : 0;

  // ---- subtitle (typewriter) ----------------------------------------
  const subAge = frame - T.subtitle;
  const chars = Math.floor(interpolate(subAge, [0, 22], [0, subtitle.length], clampOpts));
  const subSize = fontsReady
    ? Math.min(54, fitText({text: subtitle, withinWidth: safe.width, fontFamily: 'Oswald', fontWeight: 700, letterSpacing: '3px'}).fontSize)
    : 40;
  // layout bottom-up so everything stays above TikTok's bottom UI
  const subTop = safe.bottom - subSize * 1.35;
  const nameTop = subTop - nameSize * 1.0 - 12;
  const stampTop = nameTop - stampSize * 1.15 - 70;

  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: H * 0.38,
          bottom: 0,
          background: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.55) 35%, rgba(0,0,0,0.85) 80%)',
          opacity: shade,
        }}
      />

      {sAge >= 0 && (
        <div
          style={{
            position: 'absolute',
            left: safe.left,
            width: safe.width,
            top: stampTop,
            display: 'flex',
            justifyContent: 'center',
            opacity: sOp,
          }}
        >
          <div
            style={{
              transform: `rotate(-8deg) scale(${sScale})`,
              border: `10px solid ${red}`,
              outline: `4px solid ${red}`,
              outlineOffset: 8,
              padding: '6px 30px 2px',
              fontFamily: 'Anton',
              fontSize: stampSize,
              lineHeight: 1.15,
              letterSpacing: 8,
              color: red,
              background: 'rgba(40,0,0,0.35)',
              textShadow: '0 0 25px rgba(255,0,0,0.7)',
              boxShadow: '0 0 40px rgba(255,0,0,0.5), inset 0 0 30px rgba(255,0,0,0.35)',
              filter: 'url(#distress)',
            }}
          >
            {cfg.texts.stamp}
          </div>
        </div>
      )}

      {nAge >= 0 && (
        <div
          style={{
            position: 'absolute',
            left: safe.left,
            width: safe.width,
            top: nameTop,
            textAlign: 'center',
            fontFamily: 'Anton',
            fontSize: nameSize,
            lineHeight: 1,
            letterSpacing: 2,
            whiteSpace: 'nowrap',
            color: red,
            transform: `translateX(${gx}px) scale(${nScale})`,
            textShadow: glitch
              ? `8px 0 0 rgba(0,255,255,0.5), -8px 0 0 rgba(255,0,0,0.8), 0 0 50px rgba(255,0,0,0.8)`
              : `0 0 40px rgba(255,0,0,0.75), 0 0 90px rgba(255,0,0,0.45), 0 8px 0 #1a0000`,
            WebkitTextStroke: '3px #200000',
          }}
        >
          {name}
        </div>
      )}

      {subAge >= 0 && (
        <div
          style={{
            position: 'absolute',
            left: safe.left,
            width: safe.width,
            top: subTop,
            textAlign: 'center',
            fontFamily: 'Oswald',
            fontWeight: 700,
            fontSize: subSize,
            letterSpacing: 3,
            whiteSpace: 'nowrap',
            color: '#e9ddcb',
            textShadow: '0 0 14px rgba(255,0,0,0.6), 0 3px 0 #000',
          }}
        >
          {subtitle.slice(0, chars)}
          <span style={{opacity: Math.floor(frame / 6) % 2 ? 1 : 0, color: red}}>{chars < subtitle.length ? '▌' : ''}</span>
        </div>
      )}

      <svg width="0" height="0" style={{position: 'absolute'}}>
        <filter id="distress">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="9" result="n2" />
          <feColorMatrix in="n2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.72" result="m" />
          <feComposite in="d" in2="m" operator="in" />
        </filter>
      </svg>
    </div>
  );
};
