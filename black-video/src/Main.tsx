import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FPS, MUSIC} from './script';
import './theme';
import {Captions} from './components/Captions';
import {Nori} from './components/Nori';
import {Stage} from './components/Stage';
import {BehindOverlays, FrontOverlays} from './scenes/Overlays';
import {Timeline, VoiceWord, buildTimeline, cameraAt, characterX, lightAt, particleTime, poseSegments, spotX} from './timeline';
import {BlurCut, SfxTrack, cutAmountAt} from './components/media';
import {NoriInput} from './rig/noriRig';
import {buildSfx, duckedMusic} from './sfx';

export type MainProps = {
  hasVoice: boolean;
  hasMusic: boolean;
  voiceWords: VoiceWord[] | null;
  files: string[];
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

export const Main: React.FC<MainProps> = ({hasVoice, hasMusic, voiceWords, files}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const tl = useMemo(() => buildTimeline(durationInFrames, voiceWords), [durationInFrames, voiceWords]);
  const cam = cameraAt(tl, frame);
  const sfx = useMemo(() => buildSfx(tl), [tl]);
  const noriInput = useMemo<NoriInput>(
    () => ({
      segs: poseSegments(tl),
      xAt: (f: number) => characterX(tl, f),
      total: tl.total,
      fps: FPS,
      // small surprise reaction to every new card / pill / bubble
      reactions: sfx
        .filter((e) => /^(card|pill|bubble)/.test(e.label))
        .map((e) => {
          const nx = characterX(tl, e.frame);
          return {frame: e.frame, dir: nx < 900 ? 1 : nx > 1020 ? -1 : e.frame < tl.byId.secret.from ? -1 : 1};
        }),
    }),
    [tl, sfx],
  );

  return (
    <AbsoluteFill style={{backgroundColor: '#08091A'}}>
      <BlurCut amount={cutAmountAt(tl.cuts, frame)}>
        <AbsoluteFill
          style={{
            transform: `translate(${cam.dx}px, ${cam.dy}px) scale(${cam.scale})`,
            transformOrigin: `${cam.ox}px ${cam.oy}px`,
          }}
        >
          <Stage light={lightAt(tl, frame)} t={particleTime(tl, frame)} sx={spotX(tl, frame)} />
          <BehindOverlays tl={tl} files={files} />
          <Nori input={noriInput} files={files} />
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
