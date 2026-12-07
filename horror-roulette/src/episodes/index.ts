/**
 * Episode registry. To add an episode: create <id>.json (copy wendigo_vs_itachi.json), run the
 * asset / voice / timeline tools for it, then import both files here.
 */
import {EpisodeConfig, Timeline} from '../types';
import ep01 from './wendigo_vs_itachi.json';
import tl01 from './wendigo_vs_itachi.timeline.json';

export const EPISODES: {config: EpisodeConfig; timeline: Timeline}[] = [
  {config: ep01 as unknown as EpisodeConfig, timeline: tl01 as unknown as Timeline},
];
