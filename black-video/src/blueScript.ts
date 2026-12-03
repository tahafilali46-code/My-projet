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

export type BlueScene = {
  id: string;
  start: number;
  line: string; // '' = no voice (transition)
  speak: number;
  light: number; // particles brightness
  lightEnd?: number; // light at the end of the scene (ramps)
  cut?: boolean; // BlurCut into this scene
  beats: Beat[];
};

export const BLUE_SCENES: BlueScene[] = [
  {id: 'deep', start: 0.0, speak: 7.8, light: 1,
    line: 'If blue is your favourite color... psychology says you might be one of the deepest kinds of people.',
    beats: [{at: 0, gesture: 'idle'}, {at: 1.2, gesture: 'pointLeft'}, {at: 3.6, gesture: 'presentUp'}, {at: 6.2, head: 'nod'}]},
  {id: 'listener', start: 8.4, speak: 7.4, light: 1,
    line: 'Everyone comes to you when they need to talk... but almost no one asks how you are.',
    beats: [{at: 0, gesture: 'idle'}, {at: 1.4, head: 'nod'}, {at: 2.8, head: 'nod'}, {atWord: 'but', offset: 0.3, gesture: 'shrug'}, {atWord: 'asks', gesture: 'sad'}]},
  {id: 'calm', start: 16.4, speak: 4.8, light: 1,
    line: 'People who love blue are drawn to calm, honesty, and loyalty.',
    beats: [{at: 0, gesture: 'walk', walkTo: 1300, walkSeconds: 0.8}, {at: 0.85, gesture: 'pointLeft'}, {atWord: 'loyalty', offset: 0.4, gesture: 'handsOnHips'}]},
  {id: 'nodrama', start: 21.8, speak: 3.5, light: 1,
    line: "You can't stand fake people or pointless arguments.",
    beats: [{at: 0, gesture: 'walk', walkTo: 860, walkSeconds: 0.7}, {at: 0.75, gesture: 'idle', head: 'look'}, {at: 2.0, gesture: 'shrug'}, {at: 3.0, gesture: 'turnAway'}]},
  {id: 'circle', start: 25.9, speak: 6.5, light: 1,
    line: "You'd rather have a small, real circle... and not everyone gets a place in it.",
    beats: [{at: 0, gesture: 'walk', walkTo: 960, walkSeconds: 0.5}, {at: 0.6, gesture: 'happyJump'}, {atWord: 'everyone', gesture: 'pointRight'}, {at: 5.7, gesture: 'idle', head: 'nod'}]},
  {id: 'gentle', start: 33.0, speak: 9.6, light: 1,
    line: "There's a gentle side to you. You feel most at peace near the sea, under the rain, or under the night sky.",
    beats: [{at: 0.2, gesture: 'handOnHeart'}, {atWord: 'peace', gesture: 'lookUp'}, {atWord: 'sea', offset: 0.2, gesture: 'presentUp', mirror: true}, {atWord: 'night', gesture: 'peace'}]},
  {id: 'protective', start: 43.2, speak: 7.8, light: 1,
    line: 'When someone you love is hurting, you feel it too... and you\'d do anything to make them okay.',
    beats: [{at: 0, gesture: 'idle', head: 'look'}, {atWord: 'feel', gesture: 'reachOut'}, {atWord: 'anything', offset: -0.3, gesture: 'walk', walkTo: 1065, walkSeconds: 0.6}, {atWord: 'anything', offset: 0.35, gesture: 'hug'}]},
  {id: 'loyal', start: 51.6, speak: 4.8, light: 1,
    line: "And once you choose someone... you stay. Even when it's hard.",
    beats: [{at: 0, gesture: 'idle'}, {at: 1.3, head: 'look'}, {atWord: 'stay', gesture: 'handsOnHips'}, {at: 4.2, head: 'nod'}]},
  {id: 'depth', start: 57.0, speak: 8.3, light: 1,
    line: 'Blue is also the color of depth. You think before you speak... and when you finally do, people listen.',
    beats: [{at: 0, gesture: 'walk', walkTo: 960, walkSeconds: 0.6}, {at: 0.7, gesture: 'think'}, {atWord: 'speak', gesture: 'idle', head: 'nod'}, {atWord: 'finally', gesture: 'presentUp'}, {atWord: 'listen', offset: 0.4, head: 'nod'}]},
  {id: 'deeper', start: 65.9, speak: 0, light: 0.8, cut: true,
    line: '',
    beats: [{at: 0, gesture: 'idle'}]},
  {id: 'hidden', start: 67.1, speak: 10.0, light: 0.8,
    line: "But there's another side. You keep everything inside... and you can stay silent for too long, because you never want to hurt anyone.",
    beats: [{at: 0.1, gesture: 'sad'}, {atWord: 'inside', offset: -0.4, gesture: 'handOnHeart'}, {atWord: 'silent', gesture: 'sad'}, {atWord: 'because', gesture: 'think'}]},
  {id: 'drift', start: 77.7, speak: 6.5, light: 0.75, lightEnd: 0.3,
    line: "And when someone breaks your heart... you don't get angry. You just quietly drift away.",
    beats: [{at: 0, gesture: 'sad'}, {atWord: 'heart', offset: 0.2, gesture: 'handOnHeart'}, {atWord: 'quietly', offset: -0.3, gesture: 'turnAway'}, {atWord: 'drift', gesture: 'walkAway', walkTo: 1650, walkSeconds: 2.6, fadeTo: 0}]},
  {id: 'comment', start: 84.8, speak: 2.2, light: 0.95,
    line: 'If this is you... comment 💙',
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
    pivotX: 520, pivotY: 830, openStart: 0.3, openEnd: 1.0, pickAt: 1.2, badgeAt: 1.45, fanOut: 3.3,
    dropIn: 3.8, pill: 'DEEPEST', pillIn: 4.3,
  },
  listener: {ghostsFrom: [1820, 110, 1880], ghostsTo: [1250, 680, 1460], walkIn: [0.3, 1.3, 2.3], walkSeconds: 0.9, leaveWord: 'but',
    emptyBubble: 'how are you?', pill: '0 ASKED', pillWord: 'asks'},
  calm: {card: 'DESCRIBED AS', rows: [{text: 'CALM', word: 'calm', icon: 'wave'}, {text: 'HONEST', word: 'honesty', icon: 'shield'}, {text: 'LOYAL', word: 'loyalty', icon: 'anchor'}], cardIn: 0.2},
  nodrama: {ghostsX: [1310, 1560], arguingIn: 0.2, pill: 'NO DRAMA', pillIn: 2.2},
  circle: {ringIn: 0.4, friendsX: [1230, 1360], outsideX: [250, 420, 1620, 1780], pill: 'FEW BUT REAL', pillWord: 'place'},
  gentle: {pill: 'SOFT SIDE', pillIn: 0.6, panels: [{kind: 'sea', word: 'sea'}, {kind: 'rain', word: 'rain'}, {kind: 'night', word: 'sky'}], rainSeconds: 2.0},
  protective: {ghostX: 1250, sinkIn: 0.2, pill: 'PROTECTIVE', pillWord: 'okay'},
  loyal: {card: 'LOYALTY', cardIn: 0.2, fillStart: 0.6, fillEnd: 3.6, stormIn: 1.2},
  depth: {ghostsX: [280, 500, 1420, 1640], think: 'THINK', speak: 'SPEAK', listenWord: 'listen', pill: 'PEOPLE LISTEN'},
  deeper: {pill: 'THE DEEPER SIDE'},
  hidden: {pill: 'HIDDEN EMOTIONS', pillIn: 0.5, chestWord: 'inside', bubbleWord: 'silent', card: 'SILENCE', cardWord: 'long', days: ['1 day', '2 days', '5 days']},
  drift: {crackWord: 'heart', pill: 'GONE QUIETLY', pillWord: 'quietly'},
  comment: {heartIn: 0.3, pill: 'COMMENT', pillIn: 0.8, floatingHearts: 12},
};

/** Deeper side (lines 11-13): background shifts to navy, particles slow to 50 %. */
export const DEEP = {from: 'deeper', rampSeconds: 1.5, particleSpeed: 0.5};
