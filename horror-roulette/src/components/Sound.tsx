import React from 'react';
import {Audio, interpolate, random, Sequence, staticFile} from 'remotion';
import type {Scene} from '../lib/scene';

const clampOpts = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// a user-supplied public/sfx/<name>.mp3 (or .ogg/.m4a) replaces the generated .wav
const sfxFile = (scene: Scene, name: string) => staticFile(`sfx/${scene.sfx[name] ?? `${name}.wav`}`);

/**
 * All sound placement. Volumes come from config.mix; timings from config.timings.
 */
export const Sound: React.FC<{scene: Scene}> = ({scene}) => {
  const {T, cfg, ticks, sec, durationInFrames: D} = scene;
  const mix = cfg.mix;
  const at = (from: number, name: string, volume: number | ((f: number) => number), key?: string, rate = 1) => (
    <Sequence key={key ?? `${name}-${from}`} from={Math.max(0, Math.round(from))} layout="none">
      <Audio
        src={sfxFile(scene, name)}
        volume={typeof volume === 'number' ? volume * mix.master : (f: number) => volume(f) * mix.master}
        playbackRate={rate}
      />
    </Sequence>
  );

  // heartbeat: accelerating through the false stop, then racing while alive
  const beats: number[] = [];
  let t = T.spinEnd - 2;
  let gap = sec(0.5);
  while (t < T.lock - 4) {
    beats.push(t);
    t += gap;
    gap = Math.max(sec(0.3), gap - 2);
  }
  for (let b = T.lock + sec(0.35); b < T.burst - 4; b += sec(0.32)) beats.push(b);

  // ambience levels: duck under the false stop so the heartbeat is naked
  const droneVol = (f: number) =>
    mix.drone *
    interpolate(
      f,
      [0, T.spinStart, T.spinEnd - 10, T.spinEnd, T.creepStart, T.lock, T.lock + 2, D - 20, D],
      [0.5, 0.75, 1, 0.3, 0.3, 0.6, 1, 1, 0],
      clampOpts,
    );
  const breathVol = (f: number) =>
    mix.breath * interpolate(f, [0, T.spinEnd - 5, T.spinEnd, T.lock, T.lock + 5, D - 15, D], [0.6, 0.8, 1.25, 1.25, 0.5, 0.5, 0], clampOpts);

  return (
    <>
      {at(0, 'drone', droneVol)}
      {at(0, 'breath', breathVol)}
      {at(T.lever, 'clunk', mix.clunk)}
      {ticks.map((f, i) => at(f, 'tick', mix.tick * (0.8 + 0.2 * random(`tv${i}`)), `tick-${i}`, 0.9 + 0.25 * random(`tp${i}`)))}
      {beats.map((f, i) => at(f, 'heartbeat', mix.heartbeat * (f > T.lock ? 0.55 : i < 2 ? 0.8 : 1), `hb-${i}`))}
      {at(T.lock - sec(2), 'riser', (f) => mix.riser * interpolate(f, [0, sec(1.2)], [0.4, 1], clampOpts))}
      {at(T.lock, 'impact', mix.impact)}
      {at(T.lock, 'glass', mix.glass)}
      {at(T.burst - 14, 'glass', mix.glass * 0.5, 'glass-2', 1.15)}
      {at(T.burst - 4, 'whoosh', mix.whoosh)}
      {at(T.burst, 'glass', mix.glass, 'glass-3', 0.85)}
      {at(T.burst, 'growl', mix.growl)}
      {at(T.burst, 'impact', mix.impact * 0.6, 'impact-2', 0.8)}
      {at(T.burst + sec(0.6), 'siren', (f) => mix.siren * interpolate(f, [0, D - T.burst - sec(1.2), D - T.burst - sec(0.6)], [1, 1, 0], clampOpts))}
      {at(T.stamp + 4, 'stamp', mix.stamp)}
      {at(T.name, 'impact', mix.impact * 0.55, 'impact-3', 1.2)}
      {at(T.name + sec(1.2), 'growl', mix.growl * 0.55, 'growl-2', 0.8)}
    </>
  );
};
