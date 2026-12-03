import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {LAYOUT, WIDTH} from '../script';
import {C, FONT} from '../theme';
import {TimedWord} from '../timeline';
import {Heart} from './ui';

export type CaptionScene = {from: number; to: number; words: TimedWord[]};

/** Whole sentence visible, the word being spoken is teal (karaoke). One line by default. */
export const Captions: React.FC<{
  tl: {scenes: CaptionScene[]};
  y?: number;
  fontSize?: number;
  width?: number;
  wrap?: boolean;
  heartColor?: string;
}> = ({tl, y = LAYOUT.captionY, fontSize = 46, width = WIDTH, wrap = false, heartColor = '#05060D'}) => {
  const frame = useCurrentFrame();
  let si = 0;
  tl.scenes.forEach((sc, i) => {
    if (frame >= sc.from) si = i;
  });
  const s = tl.scenes[si];
  if (!s || s.words.length === 0) return null;
  const op = Math.min(
    interpolate(frame, [s.from, s.from + 3], [0, 1], {extrapolateRight: 'clamp'}),
    interpolate(frame, [s.to - 3, s.to], [1, 0], {extrapolateLeft: 'clamp'}),
  );
  let current = -1;
  s.words.forEach((w, i) => {
    if (frame >= w.from) current = i;
  });
  // after the line is finished, nothing stays highlighted
  const last = s.words[s.words.length - 1];
  if (last && frame > last.to + 6) current = -1;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width,
        top: y,
        transform: 'translateY(-50%)',
        display: 'flex',
        justifyContent: 'center',
        opacity: op,
      }}
    >
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 600,
          fontSize,
          color: C.white,
          whiteSpace: wrap ? 'normal' : 'nowrap',
          flexWrap: wrap ? 'wrap' : 'nowrap',
          justifyContent: 'center',
          textAlign: 'center',
          maxWidth: width - 80,
          rowGap: fontSize * 0.15,
          textShadow: '0 3px 14px rgba(0,0,0,0.85), 0 1px 3px rgba(0,0,0,0.9)',
          display: 'flex',
          gap: '0.28em',
          alignItems: 'center',
        }}
      >
        {s.words.map((w, i) =>
          w.text === '🖤' || w.text === '💙' ? (
            <span key={i} style={{display: 'inline-flex', transform: `translateY(4px) scale(${i === current ? 1.12 : 1})`}}>
              <Heart size={fontSize * 0.95} fill={w.text === '💙' ? '#4FA3FF' : heartColor} stroke={i === current ? C.teal : C.white} strokeWidth={7} />
            </span>
          ) : (
            <span key={i} style={{color: i === current ? C.teal : C.white}}>
              {w.text}
            </span>
          ),
        )}
      </div>
    </div>
  );
};
