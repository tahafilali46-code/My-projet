import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ItachiRig} from './ItachiRig';
import {EPISODES} from '../episodes';

export const TestItachi: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / 30;
  const ep = EPISODES[0].config;
  const ph = Math.floor(f / 60);
  const pose = [
    {t},
    {t, arm: 0.35, reach: 1},
    {t, headTilt: -0.08, headX: 12, glow: 1},
    {t, wind: 3, blink: 1},
  ][ph % 4];
  return (
    <AbsoluteFill style={{background: 'radial-gradient(#203048, #000)'}}>
      <ItachiRig c={ep.savior} width={1000} left={40} top={300} pose={pose} />
    </AbsoluteFill>
  );
};
