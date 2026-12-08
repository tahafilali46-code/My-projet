import React from 'react';
import {Composition} from 'remotion';
import {Episode} from './Episode';
import {episode as ep01} from './episodes/ep01-wendigo/config';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Episode" component={Episode as any} defaultProps={{cfg: ep01}}
      durationInFrames={ep01.timeline.durationInFrames} fps={ep01.timeline.fps} width={ep01.timeline.width} height={ep01.timeline.height} />
  </>
);
