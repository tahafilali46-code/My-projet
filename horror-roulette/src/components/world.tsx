import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {Character} from '../types';
import {H, W, clamp, lerp, noise1} from '../lib';
import {Fog, Snow, useT} from './fx';

/* ------------------------------------------------------------------ exterior: frozen forest + cabin */
/** Parallax forest. `push` 0..1 = camera dolly toward the cabin, `pan` = lateral offset px. */
export const Forest: React.FC<{
  push?: number;
  pan?: number;
  cabin?: boolean;
  bob?: number;
  tint?: string;
  redLight?: number;
  children?: React.ReactNode;
  behindCabin?: React.ReactNode;
  snow?: boolean;
}> = ({push = 0, pan = 0, cabin = true, bob = 0, tint, redLight = 0, children, behindCabin, snow = true}) => {
  const t = useT();
  const by = Math.sin(t * 2 * Math.PI * 0.9) * bob;
  const layer = (src: string, depth: number, top: number, extra: React.CSSProperties = {}) => {
    const s = 1 + push * depth;
    return (
      <Img
        src={staticFile(src)}
        style={{
          position: 'absolute',
          left: (W - 1700) / 2 + pan * depth,
          top,
          width: 1700,
          transformOrigin: `${850 - pan * depth}px ${1180 - top}px`,
          transform: `translateY(${by * depth}px) scale(${s})`,
          ...extra,
        }}
      />
    );
  };
  const cs = 1 + push * 2.4;
  return (
    <AbsoluteFill style={{background: '#05070c', overflow: 'hidden'}}>
      <Img src={staticFile('backgrounds/sky.png')} style={{position: 'absolute', width: W, height: H, transform: `scale(${1 + push * 0.05}) translateX(${pan * 0.05}px)`}} />
      {layer('backgrounds/trees_far.png', 0.4, 0)}
      {behindCabin}
      {layer('backgrounds/trees_mid.png', 0.9, 0)}
      {layer('backgrounds/ground.png', 1.6, 1180)}
      {cabin && (
        <Img
          src={staticFile('backgrounds/cabin.png')}
          style={{
            position: 'absolute',
            left: 540 - 300 + pan * 1.8,
            top: 860,
            width: 600,
            transformOrigin: '50% 100%',
            transform: `translateY(${by * 1.5}px) scale(${cs})`,
            filter: 'brightness(0.9)',
          }}
        />
      )}
      {redLight > 0 && (
        <AbsoluteFill
          style={{background: `radial-gradient(ellipse 80% 55% at 50% 35%, rgba(255,40,10,${0.55 * redLight}), rgba(120,0,0,${0.35 * redLight}) 60%, rgba(0,0,0,0) 100%)`, mixBlendMode: 'screen'}}
        />
      )}
      {children}
      <Fog y={1120} height={600} opacity={0.35} color="rgb(170,185,215)" />
      {layer('backgrounds/trees_near.png', 3.2, 0, {filter: 'brightness(0.6)'})}
      {snow && <Snow count={150} wind={50} />}
      {tint && <AbsoluteFill style={{background: tint, mixBlendMode: 'overlay'}} />}
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ interior: wall + door */
export const DOOR = {x0: 250, x1: 830, y0: 380, y1: 1560, handle: {x: 745, y: 1000}};

export const Interior: React.FC<{
  zoom?: number;
  focusX?: number;
  focusY?: number;
  feet?: number; // shadow of "feet" in the light under the door (0..1)
  doorGone?: boolean;
  shake?: number;
  dark?: number;
  children?: React.ReactNode;
  behindDoor?: React.ReactNode;
}> = ({zoom = 1, focusX = 540, focusY = 1000, feet = 0, doorGone = false, dark = 0, children, behindDoor}) => {
  const t = useT();
  const sway = noise1(t * 0.4, 2) * 90;
  return (
    <AbsoluteFill style={{background: '#020203', overflow: 'hidden'}}>
      <AbsoluteFill style={{transformOrigin: `${focusX}px ${focusY}px`, transform: `scale(${zoom})`}}>
        {doorGone && (
          <div style={{position: 'absolute', left: DOOR.x0, top: DOOR.y0, width: DOOR.x1 - DOOR.x0, height: DOOR.y1 - DOOR.y0, overflow: 'hidden', background: '#0a1020'}}>
            <div style={{position: 'absolute', left: -DOOR.x0, top: -DOOR.y0, width: W, height: H}}>
              <Forest cabin={false} push={0.15} snow />
            </div>
            {behindDoor}
          </div>
        )}
        <Img
          src={staticFile('backgrounds/interior_door.png')}
          style={{
            position: 'absolute',
            width: W,
            height: H,
            clipPath: doorGone
              ? `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 ${DOOR.y1}px, ${DOOR.x0}px ${DOOR.y1}px, ${DOOR.x0}px ${DOOR.y0}px, ${DOOR.x1}px ${DOOR.y0}px, ${DOOR.x1}px ${DOOR.y1}px, 0 ${DOOR.y1}px)`
              : undefined,
          }}
        />
        {/* cold moonlight leaking under the door */}
        {!doorGone && (
          <div
            style={{
              position: 'absolute',
              left: DOOR.x0 + 10,
              top: DOOR.y1 - 8,
              width: DOOR.x1 - DOOR.x0 - 20,
              height: 14,
              background: 'linear-gradient(90deg, rgba(150,190,255,0.25), rgba(190,215,255,0.95), rgba(150,190,255,0.25))',
              boxShadow: '0 0 40px 12px rgba(120,170,255,0.35)',
              filter: 'blur(1px)',
            }}
          >
            {[0, 1].map((i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: 190 + i * 150 + noise1(t * 0.7, i) * 30,
                  top: -4,
                  width: 110,
                  height: 22,
                  background: '#000',
                  opacity: feet,
                  filter: 'blur(5px)',
                }}
              />
            ))}
          </div>
        )}
        {/* moving branch shadow across the wall */}
        <div
          style={{
            position: 'absolute',
            left: -200 + sway,
            top: -100,
            width: 900,
            height: 1300,
            background: 'radial-gradient(ellipse 30% 60% at 60% 40%, rgba(0,0,0,0.55), rgba(0,0,0,0) 70%)',
            transform: `rotate(${18 + sway * 0.05}deg)`,
          }}
        />
        {children}
      </AbsoluteFill>
      <AbsoluteFill style={{background: `rgba(0,0,0,${dark})`}} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ blood-moon genjutsu world */
export const BloodWorld: React.FC<{push?: number; children?: React.ReactNode}> = ({push = 0, children}) => (
  <AbsoluteFill style={{background: '#100000', overflow: 'hidden'}}>
    <Img src={staticFile('backgrounds/blood_sky.png')} style={{position: 'absolute', width: W, height: H, transform: `scale(${1 + push * 0.12})`}} />
    {children}
    <Fog y={1250} height={600} opacity={0.5} color="rgb(120,0,0)" speed={10} />
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ character art */
export const CharacterArt: React.FC<{
  c: Character;
  cut?: boolean;
  width: number;
  left: number;
  top: number;
  zoom?: number;
  rim?: string;
  style?: React.CSSProperties;
  mask?: boolean;
}> = ({c, cut = false, width, left, top, zoom = 1, rim, style, mask = true}) => {
  const src = cut ? c.image.replace('.png', '_cut.png') : c.image;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width,
        transformOrigin: `${c.focus.x * 100}% ${c.focus.y * 100}%`,
        transform: `scale(${zoom})`,
        filter: rim ? `drop-shadow(0 0 6px ${rim}) drop-shadow(0 0 26px ${rim.replace(/[\d.]+\)$/, '0.35)')})` : undefined,
        ...style,
      }}
    >
      <Img
        src={staticFile(src.replace(/^assets\//, ''))}
        style={{
          width: '100%',
          display: 'block',
          WebkitMaskImage: !cut && mask ? 'radial-gradient(ellipse 62% 58% at 50% 48%, #000 55%, transparent 100%)' : undefined,
        }}
      />
    </div>
  );
};

/** Glowing eyes overlay positioned in the character's coordinate space. */
export const EyeGlow: React.FC<{c: Character; width: number; left: number; top: number; color: string; v: number; zoom?: number}> = ({
  c,
  width,
  left,
  top,
  color,
  v,
  zoom = 1,
}) => {
  if (!c.eyes || v <= 0) return null;
  const h = width * (c.image.includes('saviors') ? 1152 / 936 : 1184 / 936);
  const ew = width * 0.024;
  const eh = width * 0.014;
  return (
    <div style={{position: 'absolute', left, top, width, height: h, transformOrigin: `${c.focus.x * 100}% ${c.focus.y * 100}%`, transform: `scale(${zoom})`}}>
      {c.eyes.map(([x, y], i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: x * width - ew / 2,
            top: y * h - eh / 2,
            width: ew,
            height: eh,
            borderRadius: '50%',
            background: color,
            opacity: clamp(v),
            boxShadow: `0 0 ${ew * 0.6}px ${ew * 0.25}px ${color}, 0 0 ${ew * 2}px ${ew * 0.6}px ${color}`,
            mixBlendMode: 'screen',
          }}
        />
      ))}
    </div>
  );
};

export const lineP = (t: number, a: number, b: number) => lerp(t, a, b, 0, 1);
