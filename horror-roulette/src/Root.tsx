import React from 'react';
import {Composition} from 'remotion';
import {Episode} from './Episode';
import {EPISODES} from './episodes';
import {Test3D} from './three/Test3D';
import {TestItachi} from './three/TestItachi';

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
    <Composition id="test-3d" component={Test3D} durationInFrames={240} fps={30} width={1080} height={1920} />
    <Composition id="test-itachi" component={TestItachi} durationInFrames={240} fps={30} width={1080} height={1920} />
  </>
);
