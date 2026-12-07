import React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {noise1, type Scene} from '../lib/scene';

const clampOpts = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Darkens the world behind the creature when it bursts out. */
export const Darken: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {T} = scene;
  const o = interpolate(frame, [T.burst - 3, T.burstEnd], [0, 0.93], clampOpts);
  if (o <= 0) return null;
  return <div style={{position: 'absolute', inset: 0, background: '#050000', opacity: o}} />;
};

/** Red ambient light, vignette, flashes, grain, scanlines, black-out flickers. */
export const Atmosphere: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {T, cfg, grainFrames, flicker} = scene;
  const look = cfg.look;

  const ambient = 0.32 + 0.1 * noise1('amb', frame * 0.15) + (frame > T.lock ? 0.15 : 0);
  const redFlash = interpolate(frame - T.lock, [0, 1, 12], [0.85, 0.7, 0], clampOpts) * (frame >= T.lock ? 1 : 0);
  const whiteFlash =
    (frame === T.lock ? 0.6 : 0) + (frame >= T.burst ? interpolate(frame - T.burst, [0, 3], [0.3, 0], clampOpts) : 0);
  const stampFlash = frame >= T.stamp ? interpolate(frame - T.stamp, [4, 5, 10], [0, 0.45, 0], clampOpts) : 0;
  const leverFlash = interpolate(frame, [1, 2, 6], [0, 0.25, 0], clampOpts);
  const black = flicker(frame);

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      {/* red ambient grade */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(ellipse at 50% 45%, rgba(255,20,10,0.55) 0%, rgba(120,0,0,0.5) 55%, rgba(30,0,0,0.9) 100%)`,
          mixBlendMode: 'soft-light',
          opacity: ambient,
        }}
      />
      <div style={{position: 'absolute', inset: 0, background: '#ff2010', mixBlendMode: 'multiply', opacity: 0.08}} />
      {/* vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(ellipse 75% 62% at 50% 48%, transparent 45%, rgba(0,0,0,${look.vignette}) 100%)`,
        }}
      />
      {/* flashes */}
      <div style={{position: 'absolute', inset: 0, background: look.red, opacity: redFlash, mixBlendMode: 'screen'}} />
      <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: whiteFlash + leverFlash}} />
      <div style={{position: 'absolute', inset: 0, background: look.red, opacity: stampFlash, mixBlendMode: 'screen'}} />
      {/* film grain */}
      <Img
        src={staticFile(`generated/grain/${frame % grainFrames}.png`)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          mixBlendMode: 'overlay',
          opacity: look.grain,
          imageRendering: 'pixelated',
        }}
      />
      {/* scanlines */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.9) 0px, rgba(0,0,0,0.9) 2px, transparent 2px, transparent 5px)',
          backgroundPosition: `0 ${(frame * 1.5) % 5}px`,
          opacity: look.scanlines,
        }}
      />
      {/* rolling bar */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          height: 220,
          top: ((frame * 23) % 2400) - 300,
          background: 'linear-gradient(to bottom, transparent, rgba(255,255,255,0.035), transparent)',
        }}
      />
      {/* black-out flicker */}
      {black > 0 && <div style={{position: 'absolute', inset: 0, background: '#000', opacity: black}} />}
    </div>
  );
};
