import React, {useMemo} from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Line, Word} from '../lib/types';
import {CAPTION_FONT} from './Fonts';

type Caption = {words: (Word & {hot: boolean})[]; start: number; end: number};

const norm = (w: string) => w.toUpperCase().replace(/[^A-Z0-9']/g, '');

/** Split each spoken line into 2–5 word captions (breaking on punctuation), keep word timings,
 *  and flag highlight phrases (multi-word phrases supported). */
export const buildCaptions = (lines: Line[], highlights: string[], skip: string[]): Caption[] => {
  const phrases = highlights.map((h) => h.split(/\s+/).map(norm).filter(Boolean));
  const caps: Caption[] = [];
  for (const l of lines) {
    if (skip.includes(l.id)) continue;
    const ws = l.words.map((w) => ({...w, hot: false}));
    const ns = ws.map((w) => norm(w.word));
    for (const p of phrases)
      for (let i = 0; i + p.length <= ns.length; i++)
        if (p.every((pw, j) => ns[i + j] === pw)) for (let j = 0; j < p.length; j++) ws[i + j].hot = true;
    // 1) clauses at punctuation, 2) merge tiny clauses, 3) balance long clauses into chunks of <= 4
    const clauses: (typeof ws)[] = [];
    let cur: typeof ws = [];
    ws.forEach((w) => { cur.push(w); if (/[,.!?]$/.test(w.word)) { clauses.push(cur); cur = []; } });
    if (cur.length) clauses.push(cur);
    const merged: (typeof ws)[] = [];
    for (const c of clauses) {
      const last = merged[merged.length - 1];
      if (last && (last.length === 1 || c.length === 1) && last.length + c.length <= 5) last.push(...c);
      else merged.push([...c]);
    }
    for (const c of merged) {
      const k = Math.ceil(c.length / 4);
      const size = Math.ceil(c.length / k);
      for (let i = 0; i < c.length; i += size) {
        const ch = c.slice(i, i + size);
        caps.push({words: ch, start: ch[0].start, end: ch[ch.length - 1].end});
      }
    }
  }
  for (let i = 0; i < caps.length; i++) {
    const next = caps[i + 1];
    caps[i].end = Math.min(caps[i].end + 0.45, next ? next.start - 0.02 : caps[i].end + 0.45);
  }
  return caps;
};

/** TikTok-safe animated captions: bold uppercase, thick outline, crimson highlights, word pop-in. */
export const AnimatedSubtitles: React.FC<{lines: Line[]; highlights: string[]; skip: string[]; top?: (t: number) => number; hidden?: (t: number) => boolean}> = ({lines, highlights, skip, top, hidden}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const caps = useMemo(() => buildCaptions(lines, highlights, skip), [lines, highlights, skip]);
  const cap = caps.find((c) => t >= c.start - 0.06 && t < c.end);
  if (!cap || (hidden && hidden(t))) return null;
  const y = top ? top(t) : 1270;
  const capS = spring({frame: frame - Math.round((cap.start - 0.06) * fps), fps, config: {damping: 12, stiffness: 220, mass: 0.6}});
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 90, right: 150, top: y, display: 'flex', flexWrap: 'wrap', justifyContent: 'center',
        alignContent: 'flex-start', gap: '0 22px', transform: `scale(${0.85 + 0.15 * capS})`, transformOrigin: '50% 50%'}}>
        {cap.words.map((w, i) => {
          const on = t >= w.start - 0.05;
          const s = spring({frame: frame - Math.round((w.start - 0.05) * fps), fps, config: {damping: 10, stiffness: 260, mass: 0.5}});
          const speaking = t >= w.start - 0.05 && t < w.end + 0.05;
          return (
            <span key={i} style={{fontFamily: CAPTION_FONT, fontWeight: 700, fontSize: 84, lineHeight: 1.12, textTransform: 'uppercase',
              color: w.hot ? '#ff1f2d' : '#ffffff', opacity: on ? 1 : 0.0,
              transform: `scale(${on ? 0.6 + 0.4 * s + (speaking ? 0.06 : 0) : 0.6})`, display: 'inline-block',
              WebkitTextStroke: '14px #000', paintOrder: 'stroke fill',
              textShadow: w.hot ? '0 0 26px rgba(255,0,0,0.75), 0 6px 0 #000' : '0 6px 0 #000, 0 0 18px rgba(0,0,0,0.8)'}}>
              {w.word.replace(/[.,]$/, '')}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
