import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import type {Config} from './config';
import {useFonts} from './fonts';
import {buildScene} from './lib/scene';
import {Hero} from './components/Hero';
import {Machine} from './components/Machine';
import {Atmosphere, Darken} from './components/Overlays';
import {Sound} from './components/Sound';
import {EndTitles, WaitText} from './components/Titles';

export const HorrorRoulette: React.FC<Config> = (props) => {
  const scene = useMemo(() => buildScene(props), [props]);
  const fontsReady = useFonts();
  const frame = useCurrentFrame();

  const cam = scene.camera(frame);
  const sh = scene.shake(frame);
  const ax = cam.anchor.x + sh.x;
  const ay = cam.anchor.y + sh.y;

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {/* WORLD: machine + reel, filmed by the camera */}
      <AbsoluteFill
        style={{
          transformOrigin: '0 0',
          transform: `translate(${ax}px, ${ay}px) rotate(${sh.r}deg) scale(${cam.z}) translate(${-cam.focus.x}px, ${-cam.focus.y}px)`,
        }}
      >
        <Machine scene={scene} />
      </AbsoluteFill>

      <Darken scene={scene} />

      {/* creature: same camera shake, screen-space geometry */}
      <AbsoluteFill
        style={{
          transformOrigin: `${cam.anchor.x}px ${cam.anchor.y}px`,
          transform: `translate(${sh.x}px, ${sh.y}px) rotate(${sh.r}deg)`,
        }}
      >
        <Hero scene={scene} />
      </AbsoluteFill>

      <AbsoluteFill style={{transform: `translate(${sh.x * 0.5}px, ${sh.y * 0.5}px)`}}>
        <WaitText scene={scene} fontsReady={fontsReady} />
        <EndTitles scene={scene} fontsReady={fontsReady} />
      </AbsoluteFill>

      <Atmosphere scene={scene} />
      <Sound scene={scene} />
    </AbsoluteFill>
  );
};
