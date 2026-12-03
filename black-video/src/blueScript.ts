/**
 * "If blue is your favourite color" — EVERYTHING you may want to edit for the Blue video.
 *
 * Times are SECONDS. Each scene lasts until the next one starts.
 * Without a voiceover the starts below are used (2.3 words/s + 0.6 s pause per line).
 * With public/voiceover_blue.mp3 run `python scripts/prepare_voice.py --blue` and the
 * detected line starts replace these automatically.
 *
 * beats: what Nori does, in order. `at` = seconds after the scene start, or `atWord`
 * (+ `offset`) to follow the voice. A beat can change the gesture, start a head action
 * (nod / look), or walk somewhere (walkTo + walkSeconds, optionally fading with fadeTo).
 */

export const BLUE = '#4FA3FF';
export const LIGHT_BLUE = '#9CCBFF';
export const NAVY = '#0B1A3A';
export const BLUE_END_HOLD = 1.5;

export type Beat = {
  at?: number;
  atWord?: string;
  offset?: number;
  gesture?: string;
  mirror?: boolean;
  head?: 'nod' | 'look';
  walkTo?: number;
  walkSeconds?: number;
  fadeTo?: number; // Nori's opacity at the end of the walk
};

/**
 * SHOTS: the scene is cut into shots at the given words (quick cut, Nori just appears there).
 * left = Nori at x 480, props on the right; right = Nori at x 1440 facing left, props on the left;
 * center = x 960; close = camera 1.8x on his upper body + face; wide = camera 0.7x, more empty space;
 * none = no Nori, only the props, big and centered. `x` overrides Nori's position. cut: 'hard' | 'blur'.
 */
export type ShotType = 'left' | 'right' | 'center' | 'close' | 'wide' | 'none';
export type Shot = {at?: number; atWord?: string; offset?: number; type: ShotType; x?: number; cut?: 'hard' | 'blur'};

export type BlueScene = {
  id: string;
  start: number;
  line: string; // '' = no voice (transition)
  speak: number;
  light: number; // brightness of the background dots
  lightEnd?: number;
  cut?: boolean;
  shots: Shot[];
  beats: Beat[];
};

export const BLUE_SCENES: BlueScene[] = [
  {id: 'deep', start: 0.0, speak: 7.8, light: 1,
    line: 'If blue is your favourite color... psychology says you might be one of the deepest kinds of people.',
    shots: [{at: 0, type: 'right'}, {atWord: 'psychology', type: 'close', cut: 'blur'}],
    beats: [{at: 0, gesture: 'idle'}, {at: 1.2, gesture: 'pointLeft'}, {atWord: 'psychology', gesture: 'presentUp'}, {atWord: 'deepest', head: 'nod'}]},
  {id: 'listener', start: 8.4, speak: 7.4, light: 1,
    line: 'Everyone comes to you when they need to talk... but almost no one asks how you are.',
    shots: [{at: 0, type: 'wide'}, {atWord: 'but', type: 'none'}],
    beats: [{at: 0, gesture: 'idle'}, {at: 1.4, head: 'nod'}, {at: 2.6, gesture: 'presentUp', mirror: true}, {at: 3.4, gesture: 'idle', head: 'nod'}]},
  {id: 'calm', start: 16.4, speak: 4.8, light: 1,
    line: 'People who love blue are drawn to calm, honesty, and loyalty.',
    shots: [{at: 0, type: 'left'}],
    beats: [{at: 0, gesture: 'idle'}, {at: 0.4, gesture: 'pointRight'}, {atWord: 'loyalty', offset: 0.4, gesture: 'handsOnHips'}]},
  {id: 'nodrama', start: 21.8, speak: 3.5, light: 1,
    line: "You can't stand fake people or pointless arguments.",
    shots: [{at: 0, type: 'none'}, {atWord: 'or', type: 'close'}],
    beats: [{at: 0, gesture: 'idle'}, {atWord: 'or', gesture: 'shrug'}, {atWord: 'or', offset: 0.7, gesture: 'idle', head: 'look'}]},
  {id: 'circle', start: 25.9, speak: 6.5, light: 1,
    line: "You'd rather have a small, real circle... and not everyone gets a place in it.",
    shots: [{at: 0, type: 'wide'}],
    beats: [{at: 0, gesture: 'idle'}, {at: 0.6, gesture: 'happyJump'}, {atWord: 'everyone', gesture: 'pointRight'}, {at: 5.7, gesture: 'idle', head: 'nod'}]},
  {id: 'gentle', start: 33.0, speak: 9.6, light: 1,
    line: "There's a gentle side to you. You feel most at peace near the sea, under the rain, or under the night sky.",
    shots: [{at: 0, type: 'center'}, {atWord: 'feel', type: 'none', cut: 'blur'}, {atWord: 'sky', type: 'close', cut: 'blur'}],
    beats: [{at: 0.2, gesture: 'handOnHeart'}, {atWord: 'you', gesture: 'lookUp'}, {atWord: 'sky', gesture: 'peace'}]},
  {id: 'protective', start: 43.2, speak: 7.8, light: 1,
    line: 'When someone you love is hurting, you feel it too... and you\'d do anything to make them okay.',
    shots: [{at: 0, type: 'left'}, {atWord: 'anything', type: 'center', x: 870}],
    beats: [{at: 0, gesture: 'idle', head: 'look'}, {atWord: 'feel', gesture: 'reachOut'}, {atWord: 'anything', offset: 0.1, gesture: 'hug'}]},
  {id: 'loyal', start: 51.6, speak: 4.8, light: 1,
    line: "And once you choose someone... you stay. Even when it's hard.",
    shots: [{at: 0, type: 'wide', x: 870}, {atWord: 'even', type: 'none'}],
    beats: [{at: 0, gesture: 'idle'}, {at: 1.0, head: 'look'}, {atWord: 'stay', gesture: 'handsOnHips'}]},
  {id: 'depth', start: 57.0, speak: 8.3, light: 1,
    line: 'Blue is also the color of depth. You think before you speak... and when you finally do, people listen.',
    shots: [{at: 0, type: 'close'}, {atWord: 'think', type: 'none'}, {atWord: 'finally', type: 'wide'}],
    beats: [{at: 0, gesture: 'idle'}, {at: 0.5, gesture: 'think'}, {atWord: 'finally', gesture: 'presentUp'}, {atWord: 'listen', offset: 0.4, head: 'nod'}]},
  {id: 'deeper', start: 65.9, speak: 0, light: 1, cut: true,
    line: '',
    shots: [{at: 0, type: 'none', cut: 'blur'}],
    beats: [{at: 0, gesture: 'idle'}]},
  {id: 'hidden', start: 67.1, speak: 10.0, light: 1,
    line: "But there's another side. You keep everything inside... and you can stay silent for too long, because you never want to hurt anyone.",
    shots: [{at: 0, type: 'close'}, {atWord: 'keep', type: 'left'}, {atWord: 'stay', type: 'none'}, {atWord: 'never', type: 'right'}],
    beats: [{at: 0.1, gesture: 'sad'}, {atWord: 'keep', gesture: 'handOnHeart'}, {atWord: 'never', gesture: 'think'}]},
  {id: 'drift', start: 77.7, speak: 6.5, light: 1, lightEnd: 0.5,
    line: "And when someone breaks your heart... you don't get angry. You just quietly drift away.",
    shots: [{at: 0, type: 'close'}, {atWord: "don't", type: 'center'}, {atWord: 'quietly', type: 'wide'}],
    beats: [{at: 0, gesture: 'sad'}, {atWord: 'heart', offset: 0.2, gesture: 'handOnHeart'}, {atWord: "don't", gesture: 'sad'},
      {atWord: 'quietly', gesture: 'turnAway'}, {atWord: 'drift', gesture: 'walkAway', walkTo: 1650, walkSeconds: 2.6, fadeTo: 0}]},
  {id: 'comment', start: 84.8, speak: 2.2, light: 1,
    line: 'If this is you... comment 💙',
    shots: [{at: 0, type: 'center', cut: 'blur'}],
    beats: [{at: 0, gesture: 'walk', walkTo: 960, walkSeconds: 1.2, fadeTo: 1}, {at: 1.25, gesture: 'wave'}, {at: 2.5, gesture: 'happyJump'}]},
];

/** On-screen elements: texts + timings (seconds after the scene start, or tied to a word). */
export const BLUE_UI = {
  deep: {
    swatches: [
      {name: 'RED', color: '#E63946'},
      {name: 'ORANGE', color: '#F4842D'},
      {name: 'YELLOW', color: '#FFD166'},
      {name: 'GREEN', color: '#4CC46A'},
      {name: 'PURPLE', color: '#8E5CF7'},
      {name: 'BLUE', color: BLUE},
    ],
    pivotX: 560, pivotY: 830, openStart: 0.3, openEnd: 1.0, pickAt: 1.2, badgeAt: 1.45,
    dropAfterCut: 0.4, pill: 'DEEPEST', pillAfterCut: 0.9,
  },
  listener: {ghostsFrom: [1820, 110, 1880], ghostsTo: [1250, 680, 1460], walkIn: [0.3, 1.3, 2.3], walkSeconds: 0.9, leaveWord: 'but',
    emptyBubble: 'how are you?', pill: '0 ASKED', pillWord: 'asks'},
  calm: {card: 'DESCRIBED AS', rows: [{text: 'CALM', word: 'calm', icon: 'wave'}, {text: 'HONEST', word: 'honesty', icon: 'shield'}, {text: 'LOYAL', word: 'loyalty', icon: 'anchor'}], cardIn: 0.2},
  nodrama: {ghostsX: [760, 1160], arguingIn: 0.05, pill: 'NO DRAMA', pillWord: 'arguments'},
  circle: {ringIn: 0.4, friendsX: [1230, 1360], outsideX: [250, 420, 1620, 1780], pill: 'FEW BUT REAL', pillWord: 'place'},
  gentle: {pill: 'SOFT SIDE', pillIn: 0.6, panels: [{kind: 'sea', word: 'sea'}, {kind: 'rain', word: 'rain'}, {kind: 'night', word: 'sky'}], rainSeconds: 2.0},
  protective: {ghostX: 780, hugGhostX: 1055, sinkIn: 0.2, pill: 'PROTECTIVE', pillWord: 'okay'},
  loyal: {card: 'LOYALTY', cardIn: 0.2, fillStart: 0.6, fillEnd: 3.6, stormIn: 1.2},
  depth: {ghostsX: [280, 500, 1420, 1640], think: 'THINK', speak: 'SPEAK', listenWord: 'listen', pill: 'PEOPLE LISTEN'},
  deeper: {pill: 'THE DEEPER SIDE'},
  hidden: {pill: 'HIDDEN EMOTIONS', pillIn: 0.5, chestWord: 'inside', bubbleWord: 'silent', card: 'SILENCE', cardWord: 'long', days: ['1 day', '2 days', '5 days']},
  drift: {crackWord: 'heart', pill: 'GONE QUIETLY', pillWord: 'quietly'},
  comment: {heartIn: 0.3, pill: 'COMMENT', pillIn: 0.8, floatingHearts: 12},
};

/** Background: pure black with sparse slow blue dots. */
export const BLUE_BG = {color: '#000000', dots: 35, dotColors: [BLUE, LIGHT_BLUE], dotSize: [2, 4] as [number, number], opacity: [0.25, 0.8] as [number, number]};

/** Nori's own glow in this video (breathes; dims when sad, brighter when happy). */
export const BLUE_GLOW = {breathSeconds: 3, breathAmount: 0.15, sad: 0.5, happy: 1.3};

/** Camera per shot type. */
export const SHOT_CAMERA = {close: {scale: 1.8, push: 0.1, focusY: 430}, wide: {scale: 0.7, focusY: 880}, normalPush: 0.03};
export const SHOT_X = {left: 480, right: 1440, center: 960, close: 960, wide: 960, none: 960};
