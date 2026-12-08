import timelineJson from './timeline.json';
import {EpisodeConfig, Shot, Timeline} from '../../lib/types';

const timeline = timelineJson as unknown as Timeline;
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l]));
const S = Object.fromEntries(timeline.scenes.map((s) => [s.id, s]));
const E = timeline.events;
const st = (id: string) => L[id].start;
const en = (id: string) => L[id].speechEnd;

const M = (id: string, name: string, tagline = 'CURSED CREATURE') => ({id, name, tagline, window: `assets/monsters/${id}_window.png`});

/** Shot list: every still, its camera move and atmosphere, timed against the real voiceover. */
const shots: Shot[] = [
  // SCENE 03 — location: establishing cabin after the map
  {src: 'assets/scenes/cabin_night.png', fg: 'assets/scenes/cabin_night_fg.png', from: st('n07') - 0.2, to: S.hunter.start + 0.35, fadeIn: 0.6,
    zoom: [1.35, 1.08], y: [-60, 0], snow: 1, fog: 0.45, grade: 'night', parallax: 30, shake: 2},
  // SCENE 04 — the hunter
  {src: 'assets/scenes/father_portrait.png', fg: 'assets/scenes/father_portrait_fg.png', from: S.hunter.start, to: st('n09') + 0.25,
    zoom: [1.06, 1.16], origin: '50% 35%', snow: 0.8, grade: 'night', flicker: 0.35, fog: 0.25},
  {src: 'assets/scenes/hunter_meat_v2.png', fg: 'assets/scenes/hunter_meat_v2_fg.png', from: st('n09'), to: st('n09') + 2.1,
    zoom: [1.12, 1.24], x: [20, -20], snow: 0.8, grade: 'night', flicker: 0.3},
  {src: 'assets/scenes/meat_night_v2.png', fg: 'assets/scenes/meat_night_v2_fg.png', from: st('n09') + 1.9, to: st('n10') + 0.75, fadeOut: 0.9,
    zoom: [1.05, 1.18], snow: 0.9, grade: 'night', fog: 0.3},
  {src: 'assets/scenes/meat_morning_v2.png', fg: 'assets/scenes/meat_morning_v2_fg.png', from: st('n10') - 0.1, to: st('n12') + 0.1, fadeIn: 0.9,
    zoom: [1.18, 1.08], grade: 'morning', snow: 0.25, fog: 0.35, brightness: [0.6, 1]},
  // SCENE 05 — footprints, locals, the father laughs
  {src: 'assets/scenes/footprints_v3.png', fg: 'assets/scenes/footprints_v3_fg.png', from: st('n12') - 0.15, to: st('n13') + 0.15,
    zoom: [1.0, 1.28], origin: '50% 60%', grade: 'night', snow: 0.4, blurIn: 0.5},
  {src: 'assets/scenes/locals.png', fg: 'assets/scenes/locals_fg.png', from: st('n13') - 0.05, to: st('n15') + 0.1,
    zoom: [1.06, 1.18], x: [-25, 25], grade: 'interior', flicker: 0.6},
  {src: 'assets/scenes/father_laughs.png', fg: 'assets/scenes/father_laughs_fg.png', from: st('n15') - 0.05, to: S.forest.start + 0.3,
    zoom: [1.1, 1.2], origin: '50% 35%', grade: 'interior', flicker: 0.5},
  // SCENE 06 — into the forest, hours pass
  {src: 'assets/scenes/father_forest.png', fg: 'assets/scenes/father_forest_fg.png', from: S.forest.start, to: st('n17') + 0.15,
    zoom: [1.0, 1.32], origin: '50% 55%', flashlight: true, snow: 0.9, fog: 0.6, grade: 'night', brightness: [1, 0.7], darkenTo: 0.6},
  {src: 'assets/scenes/clock.png', fg: 'assets/scenes/clock_fg.png', from: st('n17') - 0.05, to: st('n18') + 0.1,
    zoom: [1.2, 1.08], grade: 'interior', flicker: 0.8},
  {src: 'assets/scenes/window_dark.png', from: st('n18') - 0.05, to: S.knocks.start + 0.25,
    zoom: [1.05, 1.12], grade: 'night', fog: 0.2, flicker: 0.3},
  // SCENE 07 — three knocks (first-person)
  {src: 'assets/scenes/door_pov.png', fg: 'assets/scenes/door_pov_fg.png', from: S.knocks.start, to: st('n21') + 0.1,
    zoom: [1.02, 1.3], origin: '55% 55%', grade: 'interior', flicker: 0.35, hits: E.knocks, shake: 4},
  // SCENE 08 — radio warning, then silence at the door
  {src: 'assets/scenes/radio.png', fg: 'assets/scenes/radio_fg.png', from: st('n21') - 0.05, to: E.musicCut + 0.15, fadeOut: 0.1,
    zoom: [1.12, 1.32], grade: 'interior', flicker: 0.3, led: {from: E.radioOn, to: en('f02') + 0.3, x: 50, y: 40}, hits: [E.radioOn], shake: 3},
  {src: 'assets/scenes/door_pov.png', fg: 'assets/scenes/door_pov_fg.png', from: E.musicCut + 0.1, to: st('n23') + 0.15, fadeIn: 0.05,
    zoom: [1.3, 1.31], origin: '55% 55%', grade: 'interior', brightness: [0.75, 0.6], shake: 1.5},
  // SCENE 09 — the reveal
  {src: 'assets/scenes/window_dark.png', from: st('n23') - 0.05, to: st('n24') + 0.15,
    zoom: [1.0, 1.3], origin: '50% 45%', grade: 'night', hits: E.scratch, shake: 2,
    scratches: {times: E.scratch, x: 30, y: 30, w: 40, h: 30}},
  {src: 'assets/scenes/wendigo_window.png', from: st('n24') - 0.05, to: st('n25') + 0.1,
    zoom: [1.55, 1.4], origin: '50% 28%', grade: 'night', brightness: [0.3, 0.7], shake: 2},
  {src: 'assets/scenes/wendigo_window.png', from: st('n25') - 0.05, to: st('n27') + 0.1,
    zoom: [1.7, 2.0], origin: '50% 60%', grade: 'night', brightness: [0.7, 0.9],
    eyes: {at: st('n26') + 0.15, points: [[45.2, 63.4], [59.8, 63.4]], size: 24}},
  {src: 'assets/scenes/wendigo_story.png', fg: 'assets/scenes/wendigo_story_fg.png', from: st('n27') - 0.05, to: st('w02') + 0.05,
    zoom: [1.12, 1.3], origin: '43% 26%', rot: [0, -9], grade: 'night', snow: 0.7, fog: 0.4, shake: 2,
    eyes: {at: st('n27') - 0.05, points: [[38.4, 24.5], [47.5, 24.5]], size: 16}},
  {src: 'assets/scenes/wendigo_story.png', from: st('w02') - 0.05, to: E.cutToBlack, fadeIn: 0.05, fadeOut: 0,
    zoom: [2.3, 2.9], origin: '43% 26%', rot: [-9, -12], grade: 'night', shake: 6, hits: [st('w02') + 0.3],
    eyes: {at: st('w02') - 0.1, points: [[38.4, 24.5], [47.5, 24.5]], size: 16}},
  // SCENE 10 — interactive ending
  {src: 'assets/scenes/cabin_far_red.png', fg: 'assets/scenes/cabin_far_red_fg.png', from: S.ending.start, to: timeline.duration + 0.1, fadeIn: 1.2, fadeOut: 0,
    zoom: [1.12, 1.0], grade: 'red', fog: 0.65, snow: 0.5, brightness: [0.85, 0.55], shake: 1.5,
    silhouette: {src: 'assets/monsters/wendigo_silhouette.png', x: 79, bottom: 61, h: 15, opacity: 0.85}},
];

export const episode: EpisodeConfig = {
  id: 'ep01-wendigo',
  timeline,
  monsters: {
    wendigo: {...M('wendigo', 'WENDIGO'), eyes: [[41.2, 20.2], [45.6, 20.2]]},
    skinwalker: M('skinwalker', 'SKINWALKER'),
    krampus: M('krampus', 'KRAMPUS'),
    mothman: M('mothman', 'MOTHMAN'),
    bigfoot: M('bigfoot', 'BIGFOOT'),
    chupacabra: M('chupacabra', 'CHUPACABRA'),
    blackshuck: M('blackshuck', 'BLACK SHUCK'),
    springheeledjack: M('springheeledjack', 'SPRING-HEELED JACK'),
  },
  selection: {name: 'WENDIGO', stamp: 'ESCAPED', tagline: 'NEVER FOLLOW THE VOICE'},
  location: {country: 'CANADA', region: 'NORTHERN ONTARIO', season: 'WINTER', lon: -86.5, lat: 51.0, countryIso: '124'},
  highlights: ['ESCAPED', 'WENDIGO', 'WINTER', 'FOOTPRINTS', "DON'T OPEN", 'LET ME IN', 'WHAT WOULD YOU DO?'],
  noCaptions: ['n03', 'n04', 'n30', 'n31'],
  shots,
  ending: {question: 'WHAT WOULD YOU DO?', choices: [{key: 'A', label: 'HIDE'}, {key: 'B', label: 'RUN'}, {key: 'C', label: 'FIGHT'}], outro: 'YOUR CHOICE. YOUR FATE.'},
};
