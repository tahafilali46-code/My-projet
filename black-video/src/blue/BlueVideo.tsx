/** "If blue is your favourite color": 16:9 composition + vertical TikTok version. */
import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {BLUE} from '../blueScript';
import {FPS, HEIGHT, MUSIC, WIDTH} from '../script';
import {C, FONT} from '../theme';
import {Captions} from '../components/Captions';
import {BlurCut, SfxTrack, cutAmountAt} from '../components/media';
import {Nori} from '../components/Nori';
import {Stage} from '../components/Stage';
import {NoriInput, makeNoriRig} from '../rig/noriRig';
import {duckedMusic} from '../sfx';
import {blueMarks} from './marks';
import {BlueBehind, BlueFront} from './Overlays';
import {buildBlueSfx} from './sfx';
import {BlueVoice, blueCamera, blueLight, blueParticleTime, buildBlueTimeline, deepAt, noriOpacity, noriX} from './timeline';

export type BlueProps = {hasVoice: boolean; hasMusic: boolean; voice: BlueVoice | null; files: string[]};

const useBlue = ({voice}: BlueProps) => {
  const {durationInFrames} = useVideoConfig();
  return useMemo(() => {
    const tl = buildBlueTimeline(durationInFrames, voice);
    const m = blueMarks(tl);
    const sfx = buildBlueSfx(tl, m);
    const input: NoriInput = {
      segs: tl.segs,
      heads: tl.heads,
      xAt: (f) => noriX(tl, f),
      opacityAt: (f) => noriOpacity(tl, f),
      total: durationInFrames,
      fps: FPS,
      reactions: sfx.filter((e) => /^(card|pill)/.test(e.label) && e.x !== undefined)
        .map((e) => ({frame: e.frame, dir: (e.x as number) < noriX(tl, e.frame) ? -1 : 1})),
    };
    const rig = makeNoriRig(input);
    return {tl, m, sfx, input, rig, shakes: [m.crack]};
  }, [durationInFrames, voice]);
};

/** The 16:9 picture (no audio). */
const BlueScene: React.FC<BlueProps & {captions: boolean}> = (props) => {
  const frame = useCurrentFrame();
  const {tl, m, input, rig, shakes} = useBlue(props);
  const cam = blueCamera(tl, frame, shakes);
  const p = {tl, m, files: props.files, nori: rig.stateAt};
  return (
    <AbsoluteFill style={{width: WIDTH, height: HEIGHT}}>
      <BlurCut amount={cutAmountAt(tl.cuts, frame)}>
        <AbsoluteFill style={{transform: `translate(${cam.dx}px, ${cam.dy}px) scale(${cam.scale})`, transformOrigin: `${cam.ox}px ${cam.oy}px`}}>
          <Stage light={blueLight(tl, frame)} t={blueParticleTime(tl, frame)} sx={noriX(tl, frame)} deep={deepAt(tl, frame)} />
          <BlueBehind {...p} />
          <Nori input={input} files={props.files} />
          <BlueFront {...p} />
        </AbsoluteFill>
      </BlurCut>
      {props.captions && <Captions tl={tl} y={990} wrap />}
    </AbsoluteFill>
  );
};

/** Voice (leading silence trimmed), music (15 %, ducked under effects) and sound effects. */
const BlueAudio: React.FC<BlueProps> = (props) => {
  const {sfx, tl} = useBlue(props);
  const lead = Math.round((props.voice?.lead ?? 0) * FPS);
  return (
    <>
      {props.hasVoice && <Audio src={staticFile('voiceover_blue.mp3')} startFrom={lead} />}
      {props.hasMusic && (
        <Audio src={staticFile('music.mp3')} loop
          volume={(f) => duckedMusic(sfx, f, MUSIC.volume * interpolate(f, [tl.total - 30, tl.total], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}))} />
      )}
      <SfxTrack events={sfx} files={props.files} />
    </>
  );
};

export const Blue: React.FC<BlueProps> = (props) => (
  <AbsoluteFill style={{backgroundColor: C.bg}}>
    <BlueScene {...props} captions />
    <BlueAudio {...props} />
  </AbsoluteFill>
);

// ---------------- vertical 1080x1920 ----------------

const VW = 1080;
const VH = 1920;
const SCALE = VW / WIDTH; // 0.5625
const VIDEO_H = HEIGHT * SCALE;
const VIDEO_TOP = (VH - VIDEO_H) / 2;

export const BlueVertical: React.FC<BlueProps> = (props) => {
  const frame = useCurrentFrame();
  const {tl} = useBlue(props);
  const deep = deepAt(tl, frame);
  return (
    <AbsoluteFill style={{backgroundColor: C.bg}}>
      {/* same dark sky + particles above and below the video */}
      <Stage light={blueLight(tl, frame)} t={blueParticleTime(tl, frame) + 7} sx={VW / 2} deep={deep} w={VW} h={VH} particlesOnly />
      {/* title */}
      <div style={{position: 'absolute', left: 50, right: 50, top: 250, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 72,
        lineHeight: 1.12, color: C.white, letterSpacing: 1, textShadow: '0 4px 20px rgba(0,0,0,0.7)'}}>
        IF <span style={{color: BLUE, textShadow: `0 0 24px rgba(79,163,255,0.6)`}}>BLUE</span> IS YOUR FAVORITE COLOR
      </div>
      {/* the 16:9 video, full width in the middle (soft edges) */}
      <div style={{position: 'absolute', left: 0, top: VIDEO_TOP, width: VW, height: VIDEO_H, overflow: 'hidden',
        WebkitMaskImage: 'linear-gradient(180deg, transparent 0, black 40px, black calc(100% - 40px), transparent 100%)'}}>
        <div style={{width: WIDTH, height: HEIGHT, transform: `scale(${SCALE})`, transformOrigin: '0 0', position: 'relative'}}>
          <BlueScene {...props} captions={false} />
        </div>
      </div>
      {/* big captions under the video */}
      <Captions tl={tl} y={VIDEO_TOP + VIDEO_H + 230} fontSize={64} width={VW} wrap />
      <BlueAudio {...props} />
    </AbsoluteFill>
  );
};
