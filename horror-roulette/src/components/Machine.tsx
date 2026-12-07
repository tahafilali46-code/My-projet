import React from 'react';
import {Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame} from 'remotion';
import {noise1, type Scene, type Spot} from '../lib/scene';
import {Reel} from './Reel';

const glowDiv = (s: Spot, mult: number, background: string, opacity: number, key: string) => {
  const R = s.r * mult;
  return (
    <div
      key={key}
      style={{
        position: 'absolute',
        left: s.x - R,
        top: s.y - R,
        width: R * 2,
        height: R * 2,
        borderRadius: '50%',
        background,
        opacity,
        mixBlendMode: 'screen',
        pointerEvents: 'none',
      }}
    />
  );
};

/** integral of a per-frame frequency (Hz) -> cycles, so speed changes stay smooth */
const phaseAt = (frame: number, fps: number, freq: (f: number) => number) => {
  let p = 0;
  for (let f = 0; f < frame; f++) p += freq(f) / fps;
  return p;
};

export const Machine: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {machine: m, T, fps, cfg, energy} = scene;
  const eyeC = cfg.look.eyeColor;

  // ---- owl eyes: pulse speeds up with the reel --------------------------
  const eyePhase = phaseAt(frame, fps, (f) => 0.7 + 5.5 * energy(f) + (f > T.spinEnd && f < T.lock ? 1.2 : 0));
  const pulse = 0.5 + 0.5 * Math.sin(eyePhase * Math.PI * 2);
  let eyeI = 0.35 + 0.55 * pulse + 0.3 * energy(frame);
  if (frame >= T.lock) {
    // blazing after the lock, with a nervous flicker
    eyeI = 1.25 + 0.25 * noise1('eyeflick', frame * 0.8);
  }
  if (frame < T.lever + 6) eyeI *= interpolate(frame, [0, 6], [0.2, 1]);

  // ---- candles ------------------------------------------------------------
  const candleI = (i: number) =>
    0.65 +
    0.25 * noise1(`c${i}`, frame * 0.35) +
    0.15 * noise1(`cf${i}`, frame * 1.3) +
    (frame >= T.lock && frame < T.lock + 4 ? 0.6 : 0);

  // ---- buttons: chase light ----------------------------------------------
  const btnPhase = phaseAt(frame, fps, (f) => 1.2 + 14 * energy(f));
  const lit = Math.floor(btnPhase) % Math.max(1, m.buttons.length);
  const strobe = frame >= T.lock && frame < T.burst + 10;

  // global light on the machine: darker at rest, brighter with energy, dips on flicker
  const bright = 0.78 + 0.18 * energy(frame) + 0.05 * noise1('mb', frame * 0.5);

  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div
        style={{
          position: 'absolute',
          left: m.rect.x,
          top: m.rect.y,
          width: m.rect.w,
          height: m.rect.h,
          filter: `brightness(${bright}) contrast(1.12) saturate(0.9)`,
        }}
      >
        {m.kind === 'video' ? (
          <OffthreadVideo src={staticFile(m.src)} muted style={{width: '100%', height: '100%'}} />
        ) : (
          <Img src={staticFile(m.src)} style={{width: '100%', height: '100%'}} />
        )}
      </div>

      {/* the reel lives inside the detected window */}
      <Reel scene={scene} />

      {/* candle light pools + flames */}
      {m.candles.map((c, i) => (
        <React.Fragment key={`cand${i}`}>
          {glowDiv(c, 14, 'radial-gradient(circle, rgba(255,140,40,0.35) 0%, rgba(255,80,20,0.12) 35%, transparent 70%)', candleI(i), `cp${i}`)}
          {glowDiv(c, 3.2, 'radial-gradient(circle, rgba(255,235,170,0.95) 0%, rgba(255,160,50,0.5) 35%, transparent 70%)', candleI(i), `cf${i}`)}
        </React.Fragment>
      ))}

      {/* red buttons */}
      {m.buttons.map((b, i) => {
        let on = i === lit ? 1 : 0.12;
        if (strobe) on = Math.floor((frame - T.lock) / 3) % 2 === 0 ? 1.3 : 0.2;
        if (frame >= T.burst + 10) on = 0.5 + 0.4 * noise1(`bb${i}`, frame * 0.6);
        return (
          <React.Fragment key={`btn${i}`}>
            {glowDiv(b, 1.05, 'radial-gradient(circle, rgba(255,90,80,1) 0%, rgba(255,0,0,0.8) 45%, transparent 75%)', on, `bc${i}`)}
            {glowDiv(b, 4, 'radial-gradient(circle, rgba(255,0,0,0.55) 0%, rgba(200,0,0,0.2) 40%, transparent 70%)', on, `bh${i}`)}
          </React.Fragment>
        );
      })}

      {/* owl eyes */}
      {m.eyes.map((e, i) => (
        <React.Fragment key={`eye${i}`}>
          {glowDiv(e, 1.0, `radial-gradient(circle, rgba(255,250,200,1) 0%, ${eyeC} 40%, transparent 72%)`, Math.min(1, eyeI), `ec${i}`)}
          {glowDiv(e, 3.2, `radial-gradient(circle, ${eyeC}cc 0%, ${eyeC}55 35%, transparent 70%)`, eyeI, `eh${i}`)}
          {glowDiv(e, 9, `radial-gradient(circle, ${eyeC}40 0%, transparent 60%)`, eyeI * 0.8, `ef${i}`)}
        </React.Fragment>
      ))}
    </div>
  );
};
