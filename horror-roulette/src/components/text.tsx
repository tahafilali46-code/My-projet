import React from 'react';
import {AbsoluteFill} from 'remotion';
import '@fontsource/anton';
import '@fontsource/oswald/600.css';
import '@fontsource/oswald/700.css';
import {Caption} from '../types';
import {BLUE, RED, clamp, ease, lerp} from '../lib';
import {useT} from './fx';

export const FONT = 'Anton, Impact, sans-serif';
export const FONT2 = 'Oswald, Arial Narrow, sans-serif';
const COLORS = {red: '#ff2b2b', blue: '#3d9bff'} as const;

/**
 * TikTok-style captions: bold white, black outline + shadow, 3-6 words, key words in red / blue.
 * Positioned inside the TikTok safe zone (x 80..940, y < 1560).
 */
export const Captions: React.FC<{captions: Caption[]; offset: number; y: number}> = ({captions, offset, y}) => {
  const t = useT() + offset;
  const cap = captions.find((c) => t >= c.start && t < c.end);
  if (!cap) return null;
  const k = t - cap.start;
  const pop = lerp(k, 0, 0.12, 0.86, 1, ease.outBack);
  const quoted = cap.speaker !== 'narrator';
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 80,
          width: 860,
          top: y,
          textAlign: 'center',
          transform: `scale(${pop})`,
          opacity: lerp(k, 0, 0.06, 0, 1),
        }}
      >
        {quoted && (
          <div style={{fontFamily: FONT2, fontWeight: 700, fontSize: 30, letterSpacing: 6, color: cap.speaker === 'itachi' ? COLORS.blue : '#d9d9d9', marginBottom: 6, textShadow: '0 2px 8px #000'}}>
            {cap.speaker === 'itachi' ? 'ITACHI' : 'MOTHER?'}
          </div>
        )}
        <div
          style={{
            fontFamily: FONT,
            fontSize: 74,
            lineHeight: 1.12,
            color: '#fff',
            fontStyle: quoted ? 'italic' : 'normal',
            WebkitTextStroke: '9px #000',
            paintOrder: 'stroke fill',
            textShadow: '0 6px 18px rgba(0,0,0,0.9)',
            letterSpacing: 1,
          }}
        >
          {quoted && '“'}
          {cap.words.map((w, i) => (
            <span key={i} style={{color: w.c ? COLORS[w.c] : '#fff', textShadow: w.c ? `0 0 22px ${w.c === 'red' ? RED : BLUE}, 0 6px 18px #000` : undefined}}>
              {w.w}
              {i < cap.words.length - 1 ? ' ' : ''}
            </span>
          ))}
          {quoted && '”'}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Slam-in title (two lines: small label + big name). */
export const TitleBlock: React.FC<{
  label: string;
  name: string;
  color: string;
  y: number;
  labelAt?: number;
  nameAt?: number;
  outAt?: number;
  size?: number;
}> = ({label, name, color, y, labelAt = 0, nameAt = 0.3, outAt = 1e9, size = 150}) => {
  const t = useT();
  const lo = lerp(t, labelAt, labelAt + 0.35, 0, 1) * lerp(t, outAt, outAt + 0.4, 1, 0);
  const n = t - nameAt;
  const ns = n < 0 ? 0 : lerp(n, 0, 0.22, 2.2, 1, ease.out);
  const no = (n < 0 ? 0 : lerp(n, 0, 0.12, 0, 1)) * lerp(t, outAt, outAt + 0.4, 1, 0);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', top: y, width: '100%', textAlign: 'center'}}>
        <div
          style={{
            opacity: lo,
            fontFamily: FONT2,
            fontWeight: 700,
            fontSize: 46,
            letterSpacing: 14,
            color: '#fff',
            textShadow: `0 0 18px ${color}, 0 4px 10px #000`,
            transform: `translateY(${(1 - lo) * 20}px)`,
          }}
        >
          <span style={{display: 'inline-block', width: 90, height: 4, background: color, verticalAlign: 'middle', marginRight: 22, boxShadow: `0 0 12px ${color}`}} />
          {label}
          <span style={{display: 'inline-block', width: 90, height: 4, background: color, verticalAlign: 'middle', marginLeft: 22, boxShadow: `0 0 12px ${color}`}} />
        </div>
        <div
          style={{
            opacity: no,
            transform: `scale(${ns})`,
            fontFamily: FONT,
            fontSize: name.length > 10 ? size * 0.72 : size,
            lineHeight: 1.05,
            color,
            letterSpacing: 2,
            WebkitTextStroke: '4px rgba(0,0,0,0.8)',
            paintOrder: 'stroke fill',
            textShadow: `0 0 30px ${color}, 0 0 80px ${color}, 0 8px 20px #000`,
            marginTop: 6,
          }}
        >
          {name}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const BigText: React.FC<{text: string; color?: string; y: number; at: number; size?: number; glow?: string}> = ({
  text,
  color = '#fff',
  y,
  at,
  size = 120,
  glow = RED,
}) => {
  const t = useT() - at;
  if (t < 0) return null;
  const o = clamp(t / 0.25);
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        left: 70,
        width: 940,
        textAlign: 'center',
        fontFamily: FONT,
        fontSize: size,
        lineHeight: 1.05,
        color,
        opacity: o,
        transform: `scale(${lerp(t, 0, 0.3, 1.25, 1, ease.out)})`,
        WebkitTextStroke: '5px #000',
        paintOrder: 'stroke fill',
        textShadow: `0 0 30px ${glow}, 0 0 70px ${glow}, 0 8px 20px #000`,
      }}
    >
      {text}
    </div>
  );
};
