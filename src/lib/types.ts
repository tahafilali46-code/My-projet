export type Word = {word: string; start: number; end: number};
export type Line = {
  id: string; scene: string; speaker: string; text: string; file: string;
  duration: number; fx: string | null; start: number; speechEnd: number; words: Word[];
};
export type SceneSpan = {id: string; start: number; end: number};
export type Timeline = {
  fps: number; width: number; height: number; duration: number; durationInFrames: number;
  lines: Line[]; scenes: SceneSpan[];
  events: Record<string, any>;
  roulette: {stopTime: number; startTime: number; cageWidth: number; order: string[]; loops: number; easePower: number; targetIndex: number};
};

export type Monster = {id: string; name: string; tagline: string; window: string; eyes?: [number, number][]};

/** A camera move over one still. All times are absolute seconds. */
export type Shot = {
  src: string;
  fg?: string;              // optional depth-separated foreground layer (parallax)
  from: number; to: number; // visible span (seconds)
  fadeIn?: number; fadeOut?: number;
  zoom?: [number, number]; x?: [number, number]; y?: [number, number]; rot?: [number, number];
  origin?: string;          // transform-origin e.g. '50% 30%'
  parallax?: number;        // extra fg drift in px
  brightness?: [number, number];
  grade?: 'night' | 'morning' | 'interior' | 'red' | 'none';
  shake?: number;           // handheld intensity (px)
  snow?: number;            // snowfall density 0..1
  fog?: number;             // fog opacity 0..1
  flicker?: number;         // warm light flicker amount 0..1
  flashlight?: boolean;
  blurIn?: number;          // rack-focus from blurred
  /** effects positioned in image space (percent of frame), they move with the camera */
  eyes?: {at: number; points: [number, number][]; size?: number; color?: string};
  scratches?: {times: number[]; x: number; y: number; w: number; h: number};
  led?: {from: number; to: number; x: number; y: number};
  hits?: number[];          // impact shakes (knocks, slams)
  darkenTo?: number;
  silhouette?: {src: string; x: number; bottom: number; h: number; opacity: number};        // vignette closes in over the shot (0..1)
};

export type EpisodeConfig = {
  id: string;
  timeline: Timeline;
  monsters: Record<string, Monster>;
  selection: {name: string; stamp: string; tagline: string};
  location: {country: string; region: string; season: string; lon: number; lat: number; countryIso: string};
  highlights: string[];
  noCaptions: string[];
  shots: Shot[];
  ending: {question: string; choices: {key: string; label: string}[]; outro: string};
};
