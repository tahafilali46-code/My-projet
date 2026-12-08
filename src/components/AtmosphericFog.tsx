import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

type Props = {opacity?: number; color?: string; speed?: number; low?: boolean};

/** Two drifting tileable fog layers, tinted, mostly in the lower part of frame. */
export const AtmosphericFog: React.FC<Props> = ({opacity = 0.5, color = '#9fb4d8', speed = 1, low = true}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = (frame / fps) * speed;
  const layer = (src: string, dx: number, scale: number, op: number, key: string) => (
    <div key={key} style={{position: 'absolute', inset: 0, opacity: op,
      backgroundImage: `url(${staticFile(src)})`, backgroundSize: `${1024 * scale}px ${1024 * scale}px`,
      backgroundPosition: `${dx}px ${Math.sin(t * 0.2) * 20}px`, backgroundRepeat: 'repeat'}} />
  );
  return (
    <AbsoluteFill style={{opacity, pointerEvents: 'none', mixBlendMode: 'screen',
      WebkitMaskImage: low ? 'linear-gradient(to bottom, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.6) 45%, black 80%)' : undefined}}>
      <AbsoluteFill style={{background: color, mixBlendMode: 'multiply'}} />
      {layer('assets/fx/fog_a.png', t * 22, 1.6, 0.8, 'a')}
      {layer('assets/fx/fog_b.png', -t * 38, 1.1, 0.6, 'b')}
      <AbsoluteFill style={{background: color, mixBlendMode: 'multiply'}} />
    </AbsoluteFill>
  );
};
