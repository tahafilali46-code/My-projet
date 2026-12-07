import React from 'react';
import {Composition} from 'remotion';
import {config, type Config} from './config';
import {HorrorRoulette} from './HorrorRoulette';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="HorrorRoulette"
      component={HorrorRoulette}
      width={1080}
      height={1920}
      fps={config.fps}
      durationInFrames={Math.round(config.durationSec * config.fps)}
      defaultProps={config}
      calculateMetadata={({props}) => {
        // allow --props='{"winner":"..."}' and partial nested overrides
        const merged = deepMerge(config, props as Partial<Config>);
        return {
          props: merged,
          fps: merged.fps,
          durationInFrames: Math.round(merged.durationSec * merged.fps),
        };
      }}
    />
  );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const deepMerge = <T,>(base: T, over: any): T => {
  if (over === undefined || over === null) return base;
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return over as T;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const out: any = {...base};
  for (const k of Object.keys(over)) out[k] = deepMerge((base as any)[k], over[k]);
  return out;
};
