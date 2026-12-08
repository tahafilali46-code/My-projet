import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, spring} from 'remotion';
import {EpisodeConfig} from '../lib/types';
import {MonsterCage, CAGE} from './MonsterCage';
import {MonsterSelection} from './MonsterSelection';
import {hitShake, snoise, clamp01} from '../lib/util';

const STRIP_TOP = 340;
const W = 1080;

/** Horizontal containment-cage roulette behind a stationary red laser. Reusable: everything comes from cfg. */
export const NightmareRoulette: React.FC<{cfg: EpisodeConfig; endTime: number}> = ({cfg, endTime}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const R = cfg.timeline.roulette;
  const ev = cfg.timeline.events;
  const n = R.order.length;
  const D = R.loops * n;
  const finalPos = R.loops * n + R.targetIndex;          // cage index that ends under the laser
  const posAt = (tt: number) => {
    const u = clamp01(tt / R.stopTime);
    return finalPos - D + D * (1 - Math.pow(1 - u, R.easePower));
  };
  // settle overshoot after the stop (mechanical clunk)
  const settle = t > R.stopTime ? Math.sin((t - R.stopTime) * 22) * Math.exp(-(t - R.stopTime) * 7) * 0.035 : 0;
  const pos = posAt(t) + settle;
  const vel = (posAt(t + 1 / fps) - posAt(t)) * fps;      // cages / second
  const stopped = t >= R.stopTime;
  const escaped = t >= ev.escaped;

  const tileLeft = (k: number, p: number) => W / 2 - CAGE.windowCenter + (k - p) * CAGE.tileW;
  const strip = (p: number, opacity: number, key: string) => {
    const base = Math.floor(p);
    const items = [];
    for (let k = base - 2; k <= base + 2; k++) {
      const id = R.order[((k % n) + n) % n];
      const isTarget = stopped && k === finalPos;
      const light = isTarget && escaped ? (Math.floor(t * 4) % 2 === 0 ? 'red' : 'off') : 'green';
      items.push(
        <div key={key + k} style={{position: 'absolute', left: tileLeft(k, p), top: 0}}>
          <MonsterCage monster={cfg.monsters[id]} light={light as any}
            breathe={Math.sin(t * 2.4 + k) * 0.5 + 0.5} glow={isTarget && escaped ? 0.6 + 0.4 * Math.sin(t * 8) : 0} />
        </div>,
      );
    }
    return <div key={key} style={{position: 'absolute', left: 0, top: STRIP_TOP, width: W, height: CAGE.tileH, opacity}}>{items}</div>;
  };

  // motion blur: trailing samples across the shutter interval
  const samples = Math.abs(vel) > 0.6 ? 6 : 1;
  const shutter = 0.5 / fps;
  const layers = [];
  for (let i = samples - 1; i >= 0; i--) {
    const p = pos - vel * shutter * (i / Math.max(1, samples - 1)) * 2.2;
    layers.push(strip(p, i === 0 ? 1 : 0.32, 's' + i));
  }

  const sh = hitShake(t, [R.stopTime], 26, 6);
  const idle = {x: snoise(t * 3, 1) * 2, y: snoise(t * 3, 2) * 2};
  const push = stopped ? 1 + 0.10 * clamp01((t - R.stopTime) / Math.max(0.1, endTime - R.stopTime)) : 1;
  const flash = stopped ? Math.exp(-(t - R.stopTime) * 9) : 0;
  const alarmPulse = escaped ? 0.5 + 0.5 * Math.sin((t - ev.escaped) * Math.PI * 4) : 0;

  return (
    <AbsoluteFill style={{background: '#050304', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translate(${sh.x + idle.x}px, ${sh.y + idle.y}px) scale(${push})`, transformOrigin: '50% 58%'}}>
        <Img src={staticFile('assets/roulette/plate_original.png')} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', filter: 'brightness(0.35) blur(6px)'}} />
        {layers}
        {/* static housing from the original artwork */}
        <Img src={staticFile('assets/roulette/header.png')} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 372}} />
        <div style={{position: 'absolute', left: 0, top: 366, width: 1080, height: 14, background: 'linear-gradient(#000a, #0000)'}} />
        <Img src={staticFile('assets/roulette/footer.png')} style={{position: 'absolute', left: 0, top: 1700, width: 1080, height: 220}} />
        {/* red header lamp flicker while spinning */}
        <div style={{position: 'absolute', left: 300, top: -80, width: 480, height: 260, borderRadius: '50%',
          background: 'radial-gradient(closest-side, rgba(255,30,20,0.55), rgba(255,0,0,0))', mixBlendMode: 'screen',
          opacity: 0.4 + 0.4 * Math.abs(Math.sin(t * (stopped ? 12 : 5)))}} />
        {/* stationary laser selector */}
        <Laser t={t} vel={vel} dim={escaped ? Math.max(0.35, 1 - (t - ev.escaped) * 2) : 1} />
      </AbsoluteFill>
      {/* emergency lighting */}
      <AbsoluteFill style={{background: `radial-gradient(ellipse 90% 60% at 0% 0%, rgba(255,0,0,${0.45 * alarmPulse}), rgba(0,0,0,0) 60%), radial-gradient(ellipse 90% 60% at 100% 0%, rgba(255,0,0,${0.45 * (1 - alarmPulse) * (escaped ? 1 : 0)}), rgba(0,0,0,0) 60%)`, mixBlendMode: 'screen'}} />
      <AbsoluteFill style={{background: `rgba(160,0,0,${0.18 * alarmPulse})`, mixBlendMode: 'multiply'}} />
      <AbsoluteFill style={{background: `rgba(255,${80 * flash},${60 * flash},${0.75 * flash})`, mixBlendMode: 'screen'}} />
      <MonsterSelection cfg={cfg} />
    </AbsoluteFill>
  );
};

const Laser: React.FC<{t: number; vel: number; dim: number}> = ({t, vel, dim}) => {
  const flick = (0.85 + 0.15 * Math.sin(t * 90) * Math.sin(t * 13)) * dim;
  const x = W / 2;
  return (
    <>
      <div style={{position: 'absolute', left: x - 40, top: 380, width: 80, height: 1330,
        background: 'linear-gradient(90deg, rgba(255,0,0,0) 0%, rgba(255,20,20,0.18) 40%, rgba(255,40,40,0.25) 50%, rgba(255,20,20,0.18) 60%, rgba(255,0,0,0) 100%)',
        mixBlendMode: 'screen', opacity: flick}} />
      <div style={{position: 'absolute', left: x - 2.5, top: 392, width: 5, height: 1306, background: '#ff2a2a',
        boxShadow: '0 0 12px 4px rgba(255,0,0,0.9), 0 0 40px 10px rgba(255,0,0,0.5)', opacity: flick}} />
      <div style={{position: 'absolute', left: x - 1, top: 392, width: 2, height: 1306, background: '#fff2f2', opacity: 0.9 * flick}} />
      {/* selector arrows */}
      <div style={{position: 'absolute', left: x - 34, top: 382, width: 0, height: 0, borderLeft: '34px solid transparent', borderRight: '34px solid transparent', borderTop: '48px solid #ff1e1e', filter: 'drop-shadow(0 0 14px #f00)'}} />
      <div style={{position: 'absolute', left: x - 34, top: 1660, width: 0, height: 0, borderLeft: '34px solid transparent', borderRight: '34px solid transparent', borderBottom: '48px solid #ff1e1e', filter: 'drop-shadow(0 0 14px #f00)'}} />
    </>
  );
};
