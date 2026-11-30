import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {LAYOUT, WIDTH} from '../script';
import {C, FONT} from '../theme';
import {Timeline, sceneIndexAt} from '../timeline';
import {Heart} from './ui';

/** One line, whole sentence visible, the word being spoken is teal (karaoke). */
export const Captions: React.FC<{tl: Timeline}> = ({tl}) => {
  const frame = useCurrentFrame();
  const s = tl.scenes[sceneIndexAt(tl, frame)];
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
        width: WIDTH,
        top: LAYOUT.captionY,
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
          fontSize: 46,
          color: C.white,
          whiteSpace: 'nowrap',
          textShadow: '0 3px 14px rgba(0,0,0,0.85), 0 1px 3px rgba(0,0,0,0.9)',
          display: 'flex',
          gap: '0.28em',
          alignItems: 'center',
        }}
      >
        {s.words.map((w, i) =>
          w.text === '🖤' ? (
            <span key={i} style={{display: 'inline-flex', transform: `translateY(4px) scale(${i === current ? 1.12 : 1})`}}>
              <Heart size={44} fill="#05060D" stroke={i === current ? C.teal : C.white} strokeWidth={7} />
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
