import React from 'react';
import {Composition} from 'remotion';
import {Episode} from './Episode';
import {EPISODES} from './episodes';

export const RemotionRoot: React.FC = () => (
  <>
    {EPISODES.map(({config, timeline}) => (
      <Composition
        key={config.id}
        id={config.id.replace(/_/g, '-')}
        component={Episode}
        durationInFrames={timeline.durationInFrames}
        fps={config.fps}
        width={config.width}
        height={config.height}
        defaultProps={{config, timeline}}
      />
    ))}
  </>
);
