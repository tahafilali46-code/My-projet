/** Shared composition pieces: BlurCut transition and the sound-effect track. */
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {FPS} from '../script';
import {SFX_SECONDS, SfxEvent, sfxFile, sfxGain} from '../sfx';

/** 0..1 strength of a BlurCut at this frame (`half` frames out + `half` frames in around each cut). */
export const cutAmountAt = (cuts: number[], frame: number, half = 6): number => {
  let a = 0;
  for (const c of cuts) {
    const d = Math.abs(frame + 0.5 - c);
    if (d < half) a = Math.max(a, 1 - d / half);
  }
  return a;
};

/** BlurCut: zoom 1.0 -> 1.06 + blur 0 -> 18 px out of a cut, then back in. */
export const BlurCut: React.FC<{amount: number; children: React.ReactNode}> = ({amount, children}) => (
  <AbsoluteFill style={{transform: `scale(${1 + 0.06 * amount})`, filter: amount > 0 ? `blur(${18 * amount}px)` : undefined}}>
    {children}
  </AbsoluteFill>
);

/** Each sound effect starts exactly at its event frame. */
export const SfxTrack: React.FC<{events: SfxEvent[]; files: string[]}> = ({events, files}) => (
  <>
    {events.map((e, i) => {
      const file = sfxFile(e.name, files);
      if (!file) return null;
      return (
        <Sequence key={i} from={e.frame} durationInFrames={Math.ceil((SFX_SECONDS[e.name] ?? 1) * FPS) + 6} layout="none" name={`sfx ${e.label}`}>
          <Audio src={staticFile(file)} volume={e.volume * sfxGain} />
        </Sequence>
      );
    })}
  </>
);
