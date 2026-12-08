import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';

/** Film grain (cycled noise frames), vignette and subtle letter-free crimson/blue grade. */
export const FilmLook: React.FC<{grain?: number; vignette?: number}> = ({grain = 0.09, vignette = 0.75}) => {
  const frame = useCurrentFrame();
  const g = Math.floor(frame / 2) % 6;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 75% 60% at 50% 48%, rgba(0,0,0,0) 45%, rgba(0,0,0,${vignette}) 100%)`}} />
      <Img src={staticFile(`assets/fx/grain_${g}.png`)}
        style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', opacity: grain, mixBlendMode: 'overlay',
          transform: `translate(${(frame * 37) % 7}px, ${(frame * 53) % 9}px) scale(1.02)`}} />
    </AbsoluteFill>
  );
};
