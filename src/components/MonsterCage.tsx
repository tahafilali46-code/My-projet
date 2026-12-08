import React from 'react';
import {Img, staticFile} from 'remotion';
import {Monster} from '../lib/types';
import {TITLE_FONT, CAPTION_FONT} from './Fonts';

/** Geometry of the cage tile cut from the original NIGHTMARE ROULETTE artwork (px). */
export const CAGE = {
  tileW: 718, tileH: 1375,
  win: {x: 25, y: 340, w: 623, h: 975},
  plateCx: 363, plateCy: 170,
  light: {x: 46, y: 170},
  windowCenter: 336.5,
};

type Props = {monster: Monster; light: 'green' | 'red' | 'off'; breathe?: number; glow?: number; nameColor?: string};

export const MonsterCage: React.FC<Props> = ({monster, light, breathe = 0, glow = 0, nameColor = '#f3ece4'}) => {
  const lc = light === 'green' ? '#2bff4a' : light === 'red' ? '#ff1a1a' : '#331111';
  return (
    <div style={{position: 'absolute', width: CAGE.tileW, height: CAGE.tileH}}>
      {/* window: monster art (bars + fog baked in, matching the original artwork) */}
      <div style={{position: 'absolute', left: CAGE.win.x, top: CAGE.win.y, width: CAGE.win.w, height: CAGE.win.h, overflow: 'hidden', background: '#07070a'}}>
        <Img src={staticFile(monster.window)} style={{width: '100%', height: '100%', objectFit: 'cover',
          transform: `scale(${1.03 + breathe * 0.012}, ${1.03 + breathe * 0.02})`, transformOrigin: '50% 100%'}} />
        {glow > 0 && monster.eyes && monster.eyes.map(([x, y], i) => (
          <div key={i} style={{position: 'absolute', left: `${x}%`, top: `${y}%`, width: 90, height: 90, marginLeft: -45, marginTop: -45, borderRadius: '50%',
            mixBlendMode: 'screen', opacity: Math.min(1, glow * 1.4),
            background: 'radial-gradient(circle, #fff 0%, rgba(255,240,240,0.95) 10%, rgba(255,60,60,0.45) 28%, rgba(255,0,0,0) 62%)'}} />
        ))}
        {glow > 0 && <div style={{position: 'absolute', inset: 0, background: `radial-gradient(ellipse 60% 45% at 50% 40%, rgba(255,0,0,${0.25 * glow}), rgba(0,0,0,0) 70%)`, mixBlendMode: 'screen'}} />}
      </div>
      <Img src={staticFile('assets/roulette/cage_tile.png')} style={{position: 'absolute', left: 0, top: 0, width: CAGE.tileW, height: CAGE.tileH}} />
      {/* indicator light */}
      <div style={{position: 'absolute', left: CAGE.light.x - 22, top: CAGE.light.y - 22, width: 44, height: 44, borderRadius: '50%',
        background: `radial-gradient(circle at 40% 35%, #ffffff 0%, ${lc} 35%, ${lc}88 70%, #000 100%)`,
        boxShadow: light === 'off' ? 'none' : `0 0 30px 10px ${lc}aa, 0 0 80px 20px ${lc}44`}} />
      {/* nameplate */}
      <div style={{position: 'absolute', left: CAGE.plateCx - 250, top: CAGE.plateCy - 62, width: 500, height: 124,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{fontFamily: TITLE_FONT, fontSize: 66, lineHeight: 1, color: nameColor, letterSpacing: 1,
          textShadow: '0 3px 0 #000, 0 0 12px rgba(0,0,0,0.9)', whiteSpace: 'nowrap'}}>{monster.name}</div>
        <div style={{fontFamily: CAPTION_FONT, fontWeight: 700, fontSize: 24, color: '#e0141b', marginTop: 6, letterSpacing: 1.5, whiteSpace: 'nowrap'}}>{monster.tagline}</div>
      </div>
    </div>
  );
};
