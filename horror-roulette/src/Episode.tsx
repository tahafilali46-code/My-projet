import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {EpisodeConfig, Timeline} from './types';
import {Grain} from './components/fx';
import {Captions} from './components/text';
import {SCENE_TYPES} from './scenes/Scenes';

/** Default caption heights per scene type (kept inside the TikTok safe zone, clear of faces). */
const captionY = (ep: EpisodeConfig, sceneIdx: number) => {
  const s = ep.scenes[sceneIdx];
  if (s.captionY) return s.captionY;
  if (s.type === 'roulette') return s.spin === 'nightmareSpin' ? 1530 : 660;
  return 1360;
};

export const Episode: React.FC<{config: EpisodeConfig; timeline: Timeline}> = ({config, timeline}) => {
  const {fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const t = frame / fps;
  const idx = Math.max(0, timeline.scenes.findIndex((s) => t >= s.start && t < s.end));
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {timeline.scenes.map((ts, i) => {
        const spec = config.scenes[i];
        const Comp = SCENE_TYPES[spec.type];
        const from = Math.round(ts.start * fps);
        const to = Math.round(ts.end * fps);
        return (
          <Sequence key={ts.id} from={from} durationInFrames={to - from} name={ts.id}>
            <AbsoluteFill style={{isolation: 'isolate', zIndex: 0}}>
              <Comp ep={config} spec={spec} ts={ts} />
            </AbsoluteFill>
          </Sequence>
        );
      })}
      <Grain opacity={0.085} />
      <Captions captions={timeline.captions} offset={0} y={captionY(config, idx)} />
      <Audio src={staticFile(timeline.audio)} />
    </AbsoluteFill>
  );
};
