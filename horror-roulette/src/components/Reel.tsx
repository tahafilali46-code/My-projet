import React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {containRect, tileImageBox, type Creature, type Scene} from '../lib/scene';
import {Flag} from './Flag';

export const Tile: React.FC<{
  c: Creature;
  w: number;
  h: number;
  hideImage?: boolean;
  highlight?: number;
}> = ({c, w, h, hideImage, highlight = 0}) => {
  const box = tileImageBox(w, h);
  const r = containRect(c.aspect, box);
  const label = (c.displayName ?? c.name).toUpperCase();
  const labelH = h - (box.y + box.h);
  const fontSize = Math.min(labelH * 0.52, (w * 0.78) / Math.max(6, label.length * 0.5));
  const flagW = fontSize * 1.25;
  return (
    <div
      style={{
        position: 'absolute',
        width: w,
        height: h,
        background: `radial-gradient(ellipse at 50% 42%, rgba(${90 + 120 * highlight},10,8,1) 0%, #120504 55%, #050101 100%)`,
        boxShadow: 'inset 0 0 0 3px #2a0d06, inset 0 0 0 7px #070202, inset 0 0 60px rgba(0,0,0,0.9)',
        overflow: 'hidden',
      }}
    >
      {!hideImage && (
        <Img
          src={staticFile(c.image)}
          style={{position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h}}
        />
      )}
      {/* label band */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: labelH,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: fontSize * 0.35,
          background: 'linear-gradient(to bottom, transparent, rgba(0,0,0,0.85) 30%)',
        }}
      >
        {c.country ? <Flag code={c.country} width={flagW} /> : null}
        <div
          style={{
            fontFamily: 'Oswald',
            fontWeight: 700,
            fontSize,
            letterSpacing: fontSize * 0.04,
            color: '#efe3cf',
            textShadow: `0 0 ${10 + 30 * highlight}px rgba(255,30,20,${0.5 + 0.5 * highlight}), 0 3px 0 #000`,
            whiteSpace: 'nowrap',
            lineHeight: 1,
          }}
        >
          {label}
        </div>
      </div>
      {/* tile divider edges */}
      <div style={{position: 'absolute', top: 0, bottom: 0, left: 0, width: 4, background: '#000'}} />
      <div style={{position: 'absolute', top: 0, bottom: 0, right: 0, width: 4, background: '#000'}} />
    </div>
  );
};

export const Reel: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {machine, tileW, tileH, reelPos, reelVel, tileAt, first, last, finalIdx, T, cfg} = scene;
  const win = machine.win;
  const p = reelPos(frame);
  const vPx = Math.abs(reelVel(frame)) * tileW;
  const blur = Math.min(cfg.reel.maxBlur, vPx * 0.32);
  const filterId = `mb-${frame}`;

  const tiles: React.ReactNode[] = [];
  for (let i = Math.max(first, Math.floor(p) - 2); i <= Math.min(last, Math.ceil(p) + 2); i++) {
    const x = win.w / 2 + (i - p) * tileW - tileW / 2;
    const isWinner = i === finalIdx && frame >= T.lock;
    tiles.push(
      <div key={i} style={{position: 'absolute', left: x, top: 0}}>
        <Tile
          c={tileAt(i)}
          w={tileW}
          h={tileH}
          hideImage={isWinner}
          highlight={
            isWinner
              ? 1
              : i === finalIdx - 1 && frame >= T.spinEnd && frame < T.lock
                ? 0.45 + 0.25 * Math.sin(frame * 0.9)
                : 0
          }
        />
      </div>,
    );
  }

  const pointerGlow = interpolate(frame, [T.spinEnd, T.creepStart, T.lock, T.lock + 8], [0.7, 1, 1.4, 0.6], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const red = cfg.look.red;

  return (
    <div
      style={{
        position: 'absolute',
        left: win.x,
        top: win.y,
        width: win.w,
        height: win.h,
        overflow: 'hidden',
        background: '#030000',
      }}
    >
      <svg width="0" height="0" style={{position: 'absolute'}}>
        <filter id={filterId} x="-20%" y="0" width="140%" height="100%">
          <feGaussianBlur stdDeviation={`${blur.toFixed(2)} 0`} />
        </filter>
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          filter: blur > 0.6 ? `url(#${filterId})` : undefined,
        }}
      >
        {tiles}
      </div>
      {/* speed streak darkening on the sides, gives depth like a drum */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(to right, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.35) 12%, transparent 26%, transparent 74%, rgba(0,0,0,0.35) 88%, rgba(0,0,0,0.92) 100%)',
        }}
      />
      {/* red pointer */}
      <div
        style={{
          position: 'absolute',
          left: win.w / 2 - 4,
          top: 0,
          width: 8,
          height: win.h,
          background: `linear-gradient(to bottom, ${red}, #ff6a5a 50%, ${red})`,
          boxShadow: `0 0 ${18 * pointerGlow}px ${6 * pointerGlow}px rgba(255,0,0,0.75)`,
          opacity: 0.95,
        }}
      />
      {[0, 1].map((k) => (
        <div
          key={k}
          style={{
            position: 'absolute',
            left: win.w / 2 - 26,
            top: k === 0 ? -4 : win.h - 34,
            width: 0,
            height: 0,
            borderLeft: '26px solid transparent',
            borderRight: '26px solid transparent',
            [k === 0 ? 'borderTop' : 'borderBottom']: `38px solid ${red}`,
            filter: 'drop-shadow(0 0 10px rgba(255,0,0,0.9))',
          }}
        />
      ))}
      {/* glass: inner shadow + reflection */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          boxShadow: 'inset 0 0 80px 20px rgba(0,0,0,0.9), inset 0 0 0 4px rgba(0,0,0,0.9)',
          background:
            'linear-gradient(118deg, transparent 22%, rgba(255,255,255,0.07) 30%, transparent 38%, transparent 62%, rgba(255,255,255,0.04) 68%, transparent 72%)',
        }}
      />
    </div>
  );
};
