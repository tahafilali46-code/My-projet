import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {EpisodeConfig} from '../lib/types';
import {TITLE_FONT, CAPTION_FONT} from './Fonts';
import {clamp01, hitShake} from '../lib/util';

/** "WHAT WOULD YOU DO?" + A/B/C choices revealed on the narrator's words + outro line. Reusable. */
export const InteractiveEnding: React.FC<{cfg: EpisodeConfig}> = ({cfg}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const ev = cfg.timeline.events;
  const sp = (at: number, d = 12) => spring({frame: frame - Math.round(at * fps), fps, config: {damping: d, stiffness: 200, mass: 0.7}});
  const qS = sp(ev.question - 0.05);
  const outroT = ev.choices[2] + 1.1;
  const oS = sp(outroT, 16);
  const sh = hitShake(t, ev.finalKnocks, 10, 8);
  const beat = 0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.8)), 8);
  return (
    <AbsoluteFill style={{pointerEvents: 'none', transform: `translate(${sh.x}px, ${sh.y}px)`}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 80% 50% at 50% 50%, rgba(120,0,0,${0.12 + 0.1 * beat}), rgba(0,0,0,0) 70%)`, mixBlendMode: 'screen'}} />
      {t >= ev.question - 0.05 && (
        <div style={{position: 'absolute', left: 40, right: 40, top: 470, textAlign: 'center', transform: `scale(${0.7 + 0.3 * qS})`, opacity: clamp01(qS * 1.5)}}>
          <div style={{fontFamily: TITLE_FONT, fontSize: 132, lineHeight: 1.0, color: '#fff', letterSpacing: 3,
            textShadow: '0 0 30px rgba(255,0,0,0.8), 0 6px 0 #000'}}>
            {(() => {
              const w = cfg.ending.question.split(' ');
              const h = Math.ceil(w.length / 2);
              return (<>
                <div>{w.slice(0, h).join(' ')}</div>
                <div style={{color: '#ff1f2d'}}>{w.slice(h).join(' ')}</div>
              </>);
            })()}
          </div>
          <div style={{margin: '26px auto 0', width: 360 * clamp01(qS), height: 6, background: '#e3101a', boxShadow: '0 0 16px #f00'}} />
        </div>
      )}
      <div style={{position: 'absolute', left: 150, right: 150, top: 900}}>
        {cfg.ending.choices.map((c, i) => {
          const at = ev.choices[i] - 0.04;
          if (t < at) return null;
          const s = sp(at, 10);
          return (
            <div key={c.key} style={{display: 'flex', alignItems: 'center', gap: 30, marginBottom: 34, transform: `translateX(${(1 - s) * 140}px) scale(${0.8 + 0.2 * s})`, opacity: clamp01(s * 1.6)}}>
              <div style={{width: 120, height: 120, border: '6px solid #e3101a', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: TITLE_FONT, fontSize: 84, color: '#ff1f2d', background: 'rgba(30,0,0,0.6)', boxShadow: '0 0 24px rgba(255,0,0,0.55)'}}>{c.key}</div>
              <div style={{fontFamily: TITLE_FONT, fontSize: 112, color: '#fff', letterSpacing: 6, textShadow: '0 6px 0 #000, 0 0 22px rgba(0,0,0,0.9)'}}>— {c.label}</div>
            </div>
          );
        })}
      </div>
      {t >= outroT && (
        <div style={{position: 'absolute', left: 60, right: 60, top: 1500, textAlign: 'center', opacity: clamp01(oS * 1.3), transform: `translateY(${(1 - oS) * 30}px)`,
          fontFamily: CAPTION_FONT, fontWeight: 700, fontSize: 62, letterSpacing: 5, color: '#fff', textShadow: '0 4px 0 #000, 0 0 16px rgba(0,0,0,0.9)'}}>
          {cfg.ending.outro.split('. ').map((p, i) => <span key={i} style={{color: i === 1 ? '#ff1f2d' : '#fff'}}>{p}{i === 0 ? '. ' : ''}</span>)}
        </div>
      )}
    </AbsoluteFill>
  );
};
