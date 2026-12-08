import React from 'react';
import {Audio, staticFile} from 'remotion';

/** The whole soundtrack is pre-mixed from the same timeline (scripts/mix_audio.py):
 *  voices + SFX + score with ducking and EBU R128 loudness normalisation. */
export const AudioTimeline: React.FC<{src: string}> = ({src}) => <Audio src={staticFile(src)} />;
