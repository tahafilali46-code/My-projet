import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FPS, MUSIC} from './script';
import './theme';
import {Captions} from './components/Captions';
import {Nori} from './components/Nori';
import {Stage} from './components/Stage';
import {BehindOverlays, FrontOverlays} from './scenes/Overlays';
import {Timeline, VoiceWord, buildTimeline, cameraAt, cutAmount} from './timeline';
import {SFX_SECONDS, SfxEvent, buildSfx, duckedMusic, sfxFile, sfxGain} from './sfx';

export type MainProps = {
  hasVoice: boolean;
  hasMusic: boolean;
  voiceWords: VoiceWord[] | null;
  files: string[];
};

/** BlurCut: 6 frames of zoom 1.0 -> 1.06 + blur 0 -> 18 px out of a cut, then back in. */
const BlurCut: React.FC<{tl: Timeline; children: React.ReactNode}> = ({tl, children}) => {
  const frame = useCurrentFrame();
  const a = cutAmount(tl, frame);
  return (
    <AbsoluteFill style={{transform: `scale(${1 + 0.06 * a})`, filter: a > 0 ? `blur(${18 * a}px)` : undefined}}>
      {children}
    </AbsoluteFill>
  );
};

const musicVolume = (tl: Timeline, f: number) => {
  const soft = tl.byId[MUSIC.softerFrom].from;
  const stop = tl.byId[MUSIC.stopAt].from;
  const back = tl.byId[MUSIC.backAt].from;
  const stopFade = Math.round(MUSIC.stopFadeSeconds * FPS);
  const backFade = Math.round(MUSIC.backFadeSeconds * FPS);
  const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
  if (f < soft) return MUSIC.volume;
  if (f < stop - stopFade) return interpolate(f, [soft, soft + 30], [MUSIC.volume, MUSIC.softerVolume], c);
  if (f < back) return interpolate(f, [stop - stopFade, stop], [MUSIC.softerVolume, 0], c);
  const fadeIn = interpolate(f, [back, back + backFade], [0, MUSIC.volume], c);
  const fadeOut = interpolate(f, [tl.total - 30, tl.total], [1, 0], c);
  return fadeIn * fadeOut;
};

/** Each sound effect starts exactly at its event frame. */
const SfxTrack: React.FC<{events: SfxEvent[]; files: string[]}> = ({events, files}) => (
  <>
    {events.map((e, i) => {
      const file = sfxFile(e.name, files);
      if (!file) return null;
      return (
        <Sequence key={i} from={e.frame} durationInFrames={Math.ceil(SFX_SECONDS[e.name] * FPS) + 6} layout="none" name={`sfx ${e.label}`}>
          <Audio src={staticFile(file)} volume={e.volume * sfxGain} />
        </Sequence>
      );
    })}
  </>
);

export const Main: React.FC<MainProps> = ({hasVoice, hasMusic, voiceWords, files}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const tl = useMemo(() => buildTimeline(durationInFrames, voiceWords), [durationInFrames, voiceWords]);
  const cam = cameraAt(tl, frame);
  const sfx = useMemo(() => buildSfx(tl), [tl]);

  return (
    <AbsoluteFill style={{backgroundColor: '#08091A'}}>
      <BlurCut tl={tl}>
        <AbsoluteFill
          style={{
            transform: `translate(${cam.dx}px, ${cam.dy}px) scale(${cam.scale})`,
            transformOrigin: `${cam.ox}px ${cam.oy}px`,
          }}
        >
          <Stage tl={tl} />
          <BehindOverlays tl={tl} files={files} />
          <Nori tl={tl} files={files} />
          <FrontOverlays tl={tl} files={files} />
        </AbsoluteFill>
      </BlurCut>
      <Captions tl={tl} />
      {hasVoice && <Audio src={staticFile('voiceover.mp3')} />}
      {hasMusic && <Audio src={staticFile('music.mp3')} loop volume={(f) => duckedMusic(sfx, f, musicVolume(tl, f))} />}
      <SfxTrack events={sfx} files={files} />
    </AbsoluteFill>
  );
};
