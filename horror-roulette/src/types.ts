export type Seg = [number, number];
export type RegionSpec = Seg[] | {freeze: number; liveFrom?: number; live?: Seg[]};
export type Character = {
  name: string;
  image: string;
  ability: string;
  color: string;
  focus: {x: number; y: number};
  eyes?: [number, number][];
};
export type SpinSpec = {
  top: RegionSpec;
  middle: RegionSpec;
  bottom: RegionSpec;
  impactAt: number;
  duration: number;
};
export type SceneSpec = {
  id: string;
  type: 'roulette' | 'reveal' | 'story' | 'result';
  tint: string;
  spin?: 'nightmareSpin' | 'saviorSpin';
  who?: 'nightmare' | 'savior';
  title?: string[];
  status?: [string, string, string][];
  finalText?: string;
  captionY?: number;
};
export type EpisodeConfig = {
  id: string;
  title: string;
  fps: number;
  width: number;
  height: number;
  nightmare: Character;
  savior: Character;
  roulette: {
    video: string;
    regions: {top: Seg; middle: Seg; bottom: Seg};
    nightmareSpin: SpinSpec;
    saviorSpin: SpinSpec;
  };
  scenes: SceneSpec[];
};
export type Beat = {
  shot: string | null;
  start: number;
  end: number;
  line?: string;
  lineStart?: number;
  lineEnd?: number;
};
export type TimedScene = {id: string; type: string; start: number; end: number; duration: number; beats: Beat[]};
export type Caption = {start: number; end: number; speaker: string; words: {w: string; c: 'red' | 'blue' | null}[]};
export type Timeline = {
  id: string;
  fps: number;
  duration: number;
  durationInFrames: number;
  audio: string;
  scenes: TimedScene[];
  captions: Caption[];
};

/** Props every story shot receives. Times are in seconds, relative to the shot start. */
export type ShotProps = {
  ep: EpisodeConfig;
  dur: number;
  lineStart: number;
  lineEnd: number;
};
