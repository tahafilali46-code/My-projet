import React from 'react';
import {AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate} from 'remotion';
import {Shot} from '../lib/types';
import {windowOpacity, prog, lerp, snoise, clamp01, hitShake} from '../lib/util';
import {SnowParticles} from './SnowParticles';
import {AtmosphericFog} from './AtmosphericFog';

const GRADES: Record<string, {filter: string; overlay: string; blend: any}> = {
  night: {filter: 'brightness(0.82) contrast(1.18) saturate(0.62)', overlay: 'rgba(40,70,140,0.38)', blend: 'multiply'},
  morning: {filter: 'brightness(1.02) contrast(1.05) saturate(0.45)', overlay: 'rgba(150,170,200,0.22)', blend: 'soft-light'},
  interior: {filter: 'brightness(0.86) contrast(1.15) saturate(0.78)', overlay: 'rgba(60,40,90,0.25)', blend: 'multiply'},
  red: {filter: 'brightness(0.75) contrast(1.25) saturate(0.7)', overlay: 'rgba(150,0,10,0.42)', blend: 'multiply'},
  none: {filter: 'none', overlay: 'rgba(0,0,0,0)', blend: 'normal'},
};

/** One still brought to life: camera move, depth parallax, handheld drift, grade, light, snow, fog. */
const ShotLayer: React.FC<{shot: Shot; offset: number; shakeHits?: number[]}> = ({shot, offset}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = offset + frame / fps;                       // absolute seconds
  const u = prog(t, shot.from, shot.to, (x) => x);      // linear progress for continuous camera motion
  const ue = prog(t, shot.from, shot.to);               // eased
  const z = shot.zoom ? lerp(shot.zoom[0], shot.zoom[1], ue) : 1.08;
  const x = shot.x ? lerp(shot.x[0], shot.x[1], ue) : 0;
  const y = shot.y ? lerp(shot.y[0], shot.y[1], ue) : 0;
  const r = shot.rot ? lerp(shot.rot[0], shot.rot[1], ue) : 0;
  const hs = shot.shake ?? 3;
  const hit = shot.hits ? hitShake(t, shot.hits, 22, 8) : {x: 0, y: 0};
  const hx = snoise(t * 0.9, 3) * hs, hy = snoise(t * 0.8, 5) * hs, hr = snoise(t * 0.5, 7) * hs * 0.05;
  const op = windowOpacity(t, shot.from, shot.to, shot.fadeIn ?? 0.35, shot.fadeOut ?? 0.35);
  const g = GRADES[shot.grade ?? 'night'];
  const br = shot.brightness ? lerp(shot.brightness[0], shot.brightness[1], ue) : 1;
  const blur = shot.blurIn ? interpolate(t, [shot.from, shot.from + shot.blurIn], [14, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
  const flick = shot.flicker ? 1 - shot.flicker * (0.5 + 0.5 * snoise(t * 9, 11)) * (Math.sin(t * 31) > 0.85 ? 1.6 : 0.6) : 1;
  const par = shot.parallax ?? 18;
  const baseT = `translate(${x + hx + hit.x}px, ${y + hy + hit.y}px) rotate(${r + hr}deg) scale(${z})`;
  const fgT = `translate(${x + hx * 1.6 + hit.x * 1.3 - par * (u - 0.5)}px, ${y + hy * 1.6 + hit.y * 1.3}px) rotate(${r + hr}deg) scale(${z * 1.035})`;
  const imgStyle: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'};
  if (op <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: op, overflow: 'hidden'}}>
      <AbsoluteFill style={{filter: `${g.filter} brightness(${br * flick})${blur ? ` blur(${blur}px)` : ''}`}}>
        <AbsoluteFill style={{transform: baseT, transformOrigin: shot.origin ?? '50% 50%'}}>
          <Img src={staticFile(shot.src)} style={imgStyle} />
          {shot.silhouette && (
            <Img src={staticFile(shot.silhouette.src)} style={{position: 'absolute', left: `${shot.silhouette.x}%`, top: `${shot.silhouette.bottom - shot.silhouette.h}%`,
              height: `${shot.silhouette.h}%`, transform: `translateX(-50%) scaleX(${1 + 0.01 * Math.sin(t * 1.3)})`, filter: 'blur(1.5px)',
              opacity: shot.silhouette.opacity * (0.75 + 0.25 * Math.sin(t * 0.9))}} />
          )}
          {shot.scratches && <Scratches t={t} {...shot.scratches} />}
          {shot.led && <Led t={t} {...shot.led} />}
          {shot.eyes && <Eyes t={t} {...shot.eyes} />}
        </AbsoluteFill>
        {shot.fg && (
          <AbsoluteFill style={{transform: fgT, transformOrigin: shot.origin ?? '50% 50%'}}>
            <Img src={staticFile(shot.fg)} style={imgStyle} />
          </AbsoluteFill>
        )}
      </AbsoluteFill>
      <AbsoluteFill style={{background: g.overlay, mixBlendMode: g.blend}} />
      {shot.flicker ? (
        <AbsoluteFill style={{background: 'radial-gradient(ellipse 70% 50% at 50% 55%, rgba(255,170,90,0.22), rgba(0,0,0,0) 70%)',
          mixBlendMode: 'screen', opacity: flick}} />
      ) : null}
      {shot.flashlight && <Flashlight t={t} from={shot.from} />}
      {shot.darkenTo ? <AbsoluteFill style={{background: `radial-gradient(ellipse 60% 45% at 50% 45%, rgba(0,0,0,0) 20%, rgba(0,0,0,${shot.darkenTo * ue}) 100%)`}} /> : null}
      {shot.fog ? <AtmosphericFog opacity={shot.fog} color={shot.grade === 'red' ? '#d42030' : '#9fb4d8'} /> : null}
      {shot.snow ? <SnowParticles density={shot.snow} seed={Math.round(shot.from * 10)} /> : null}
    </AbsoluteFill>
  );
};

/** glowing eyes that ignite at `at`, with a subtle breathing pulse */
const Eyes: React.FC<{t: number; at: number; points: [number, number][]; size?: number; color?: string}> = ({t, at, points, size = 26, color = '255,255,255'}) => {
  if (t < at) return null;
  const a = clamp01((t - at) / 0.25) * (0.85 + 0.15 * Math.sin(t * 5));
  return (
    <>
      {points.map(([x, y], i) => (
        <div key={i} style={{position: 'absolute', left: `${x}%`, top: `${y}%`, width: size * 6, height: size * 6, marginLeft: -size * 3, marginTop: -size * 3,
          borderRadius: '50%', mixBlendMode: 'screen', opacity: a,
          background: `radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(255,255,255,1) 6%, rgba(${color},0.9) 12%, rgba(${color},0.4) 26%, rgba(${color},0) 60%)`, filter: 'blur(1px)'}} />
      ))}
    </>
  );
};

/** claw marks drawn across the glass */
const Scratches: React.FC<{t: number; times: number[]; x: number; y: number; w: number; h: number}> = ({t, times, x, y, w, h}) => (
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, overflow: 'visible'}}>
    {times.map((st, k) => {
      const u = clamp01((t - st) / 0.7);
      if (u <= 0) return null;
      return [0, 1, 2, 3].map((i) => {
        const x0 = 12 + i * 12 + k * 30, len = 160;
        return <path key={k + '-' + i} d={`M ${x0} ${8 + i * 3} Q ${x0 + 14} ${45} ${x0 + 4 + k * 6} ${88 - i * 4}`} fill="none" stroke="rgba(230,240,255,0.85)"
          strokeWidth={5} strokeDasharray={len} strokeDashoffset={len * (1 - u)} style={{filter: 'drop-shadow(0 0 1px #fff)'}} vectorEffect="non-scaling-stroke" />;
      });
    })}
  </svg>
);

/** radio LED + display glow while transmitting */
const Led: React.FC<{t: number; from: number; to: number; x: number; y: number}> = ({t, from, to, x, y}) => {
  const on = t >= from && t < to;
  const a = on ? 0.65 + 0.35 * Math.abs(Math.sin(t * 23)) : 0.15;
  return <div style={{position: 'absolute', left: `${x}%`, top: `${y}%`, width: 260, height: 260, marginLeft: -130, marginTop: -130, borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,30,30,0.9) 8%, rgba(255,0,0,0.35) 25%, rgba(255,0,0,0) 60%)', mixBlendMode: 'screen', opacity: a}} />;
};

const Flashlight: React.FC<{t: number; from: number}> = ({t, from}) => {
  const cx = 50 + snoise(t * 0.7, 21) * 14 + Math.sin((t - from) * 0.8) * 6;
  const cy = 58 + snoise(t * 0.6, 22) * 6;
  return (
    <>
      <AbsoluteFill style={{background: `radial-gradient(circle at ${cx}% ${cy}%, rgba(0,0,0,0) 0px, rgba(0,0,0,0.15) 160px, rgba(0,0,0,0.78) 480px)`}} />
      <AbsoluteFill style={{background: `radial-gradient(circle at ${cx}% ${cy}%, rgba(255,245,220,0.28) 0px, rgba(255,245,220,0) 300px)`, mixBlendMode: 'screen'}} />
    </>
  );
};

/** Plays every shot of the episode in its own Sequence (absolute timing from the config). */
export const CinematicScene: React.FC<{shots: Shot[]; shake?: (t: number) => {x: number; y: number}}> = ({shots, shake}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const s = shake ? shake(t) : {x: 0, y: 0};
  return (
    <AbsoluteFill style={{background: '#000', transform: `translate(${s.x}px, ${s.y}px) scale(1.03)`}}>
      {shots.map((sh, i) => {
        const f0 = Math.max(0, Math.floor(sh.from * fps));
        const dur = Math.ceil((sh.to - sh.from) * fps) + 2;
        return (
          <Sequence key={i} from={f0} durationInFrames={dur} layout="none">
            <ShotLayer shot={sh} offset={f0 / fps} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
