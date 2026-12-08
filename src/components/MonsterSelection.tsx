import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {EpisodeConfig} from '../lib/types';
import {TITLE_FONT, CAPTION_FONT} from './Fonts';
import {clamp01} from '../lib/util';

/** ESCAPED stamp + monster title + tagline, revealed in sync with the narration. */
export const MonsterSelection: React.FC<{cfg: EpisodeConfig}> = ({cfg}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const ev = cfg.timeline.events;
  const L = Object.fromEntries(cfg.timeline.lines.map((l) => [l.id, l]));
  const nameT = L['n03'].start - 0.05;
  const tagT = L['n04'].start - 0.05;
  const sp = (at: number, damping = 11) => spring({frame: frame - Math.round(at * fps), fps, config: {damping, stiffness: 180, mass: 0.9}});
  const stampS = sp(ev.escaped, 9);
  const stampScale = 2.6 - 1.6 * stampS;
  const stampOp = t >= ev.escaped ? clamp01((t - ev.escaped) * 12) : 0;
  const nameS = sp(nameT);
  const tagS = sp(tagT, 14);
  const jitter = t >= ev.escaped ? Math.sin(t * 50) * Math.exp(-(t - ev.escaped) * 5) * 6 : 0;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {t >= ev.escaped && (
        <div style={{position: 'absolute', left: 0, right: 0, top: 1060, height: 600,
          background: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.78) 40%, rgba(0,0,0,0.85) 100%)', opacity: clamp01((t - ev.escaped) * 3)}} />
      )}
      {/* ESCAPED stamp */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 760, display: 'flex', justifyContent: 'center', opacity: stampOp}}>
        <div style={{transform: `translate(${jitter}px, 0) rotate(-9deg) scale(${stampScale})`, padding: '8px 34px 2px', border: '10px solid #e3101a',
          borderRadius: 14, fontFamily: TITLE_FONT, fontSize: 150, lineHeight: 1.05, color: '#ff1d25', letterSpacing: 8,
          background: 'rgba(40,0,0,0.35)', boxShadow: '0 0 40px rgba(255,0,0,0.6), inset 0 0 30px rgba(255,0,0,0.35)',
          textShadow: '0 0 30px rgba(255,0,0,0.9), 0 4px 0 #300'}}>
          {cfg.selection.stamp}
        </div>
      </div>
      {/* monster name */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 1235, textAlign: 'center', opacity: clamp01(nameS * 1.5),
        transform: `scale(${0.6 + 0.4 * nameS})`, fontFamily: TITLE_FONT, fontSize: 168, letterSpacing: 10, color: '#fff',
        textShadow: '0 0 28px rgba(255,0,0,0.85), 0 6px 0 #000, 0 0 4px #000'}}>
        {cfg.selection.name}
      </div>
      <div style={{position: 'absolute', left: 60, right: 60, top: 1440, textAlign: 'center', opacity: clamp01(tagS * 1.5),
        transform: `translateY(${(1 - tagS) * 40}px)`, fontFamily: CAPTION_FONT, fontWeight: 700, fontSize: 58, letterSpacing: 6, color: '#ff2a2a',
        textShadow: '0 0 18px rgba(255,0,0,0.7), 0 3px 0 #000'}}>
        {cfg.selection.tagline}
      </div>
    </AbsoluteFill>
  );
};
