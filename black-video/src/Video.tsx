import React from 'react';
import {CalculateMetadataFunction, Composition, getStaticFiles, staticFile} from 'remotion';
import {getAudioDurationInSeconds} from '@remotion/media-utils';
import {DURATION_IN_FRAMES, END_HOLD_SECONDS, FPS, HEIGHT, WIDTH} from './script';
import {Main, MainProps} from './Main';
import {VoiceWord} from './timeline';
import {Blue, BlueProps, BlueVertical} from './blue/BlueVideo';
import {BlueVoice, blueTotalFrames} from './blue/timeline';

/**
 * Looks at public/ before rendering:
 *  - public/voiceover.mp3   -> used as the audio track (video gets longer if the voice is longer)
 *  - public/voiceover.json  -> optional word timestamps [{word,start,end}] to align scenes + captions
 *  - public/music.mp3       -> optional background music
 *  - public/nori/*.png      -> character poses (a vector Nori is drawn when they are missing)
 */
const calculateMetadata: CalculateMetadataFunction<MainProps> = async ({props}) => {
  const files = getStaticFiles().map((f) => f.name.replace(/^\/+/, ''));
  const hasVoice = files.includes('voiceover.mp3');
  const hasMusic = files.includes('music.mp3');
  let voiceWords: VoiceWord[] | null = null;
  let durationInFrames = DURATION_IN_FRAMES;

  if (files.includes('voiceover.json')) {
    const data = await fetch(staticFile('voiceover.json')).then((r) => r.json());
    voiceWords = Array.isArray(data) ? data : data.words ?? null;
  }
  if (hasVoice) {
    const seconds = await getAudioDurationInSeconds(staticFile('voiceover.mp3'));
    durationInFrames = Math.max(DURATION_IN_FRAMES, Math.ceil((seconds + END_HOLD_SECONDS) * FPS));
  }
  return {durationInFrames, props: {...props, files, hasVoice, hasMusic, voiceWords}};
};

/** Blue: public/voiceover_blue.mp3 + voiceover_blue.json (made by scripts/prepare_voice.py --blue). */
const blueMetadata: CalculateMetadataFunction<BlueProps> = async ({props}) => {
  const files = getStaticFiles().map((f) => f.name.replace(/^\/+/, ''));
  let voice: BlueVoice | null = null;
  if (files.includes('voiceover_blue.json')) {
    voice = await fetch(staticFile('voiceover_blue.json')).then((r) => r.json());
  }
  return {
    durationInFrames: blueTotalFrames(voice),
    props: {...props, files, voice, hasVoice: files.includes('voiceover_blue.mp3'), hasMusic: files.includes('music.mp3')},
  };
};
const blueDefaults: BlueProps = {hasVoice: false, hasMusic: false, voice: null, files: []};

export const RemotionRoot: React.FC = () => (
  <>
  <Composition id="Blue" component={Blue} width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={2700}
    defaultProps={blueDefaults} calculateMetadata={blueMetadata} />
  <Composition id="BlueVertical" component={BlueVertical} width={1080} height={1920} fps={FPS} durationInFrames={2700}
    defaultProps={blueDefaults} calculateMetadata={blueMetadata} />
  <Composition
    id="Black"
    component={Main}
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={DURATION_IN_FRAMES}
    defaultProps={{hasVoice: false, hasMusic: false, voiceWords: null, files: []}}
    calculateMetadata={calculateMetadata}
  />
  </>
);
