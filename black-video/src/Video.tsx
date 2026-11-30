import React from 'react';
import {CalculateMetadataFunction, Composition, getStaticFiles, staticFile} from 'remotion';
import {getAudioDurationInSeconds} from '@remotion/media-utils';
import {DURATION_IN_FRAMES, END_HOLD_SECONDS, FPS, HEIGHT, WIDTH} from './script';
import {Main, MainProps} from './Main';
import {VoiceWord} from './timeline';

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

export const RemotionRoot: React.FC = () => (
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
);
