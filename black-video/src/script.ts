/**
 * EVERYTHING you may want to edit lives here: lines, times, poses, positions,
 * light levels and the text / timing of every on-screen element.
 *
 * Times are in SECONDS. `start` = when the scene begins (it lasts until the next one).
 * `speak` = how long the line takes to say (captions are spread over it).
 * UI times (`in`, `at`, ...) are seconds AFTER the scene start.
 */

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION_IN_FRAMES = 1990; // ~66.3 s
export const END_HOLD_SECONDS = 1.4; // hold after the last line

/** Gestures of the rigged Nori. point: mirror=true points LEFT (screen), otherwise right.
 *  wave: one-arm goodbye (same side rule). shrug / hips: both arms out 40 / 30 deg. */
export type Pose = 'idle' | 'point' | 'happy' | 'think' | 'sad' | 'walk' | 'shrug' | 'wave' | 'hips';

export type SceneId =
  | 'hook' | 'secret' | 'depressed' | 'tired' | 'prove' | 'observer' | 'friends' | 'letgo'
  | 'notclose' | 'strong' | 'nobody' | 'trust' | 'silent' | 'reveal' | 'lonely' | 'comment';

export type Scene = {
  id: SceneId;
  start: number;
  line: string;
  speak: number;
  pose: Pose;
  /** point.png points right; mirror makes it point left */
  mirror?: boolean;
  /** character centre x in px (target position for this scene) */
  x: number;
  /** extra pose changes inside the scene (seconds after the scene start) */
  poses?: {at?: number; atWord?: string; offset?: number; pose: Pose; mirror?: boolean}[];
  /** multiplies spotlight + particle opacity */
  light: number;
  /** BlurCut transition into this scene (character jumps to x instead of walking) */
  cut?: boolean;
  /** soft teal glow behind the character */
  glow?: boolean;
};

export const SCENES: Scene[] = [
  // Nori is already centre stage at frame 0 (soft fade + pop), the fan is on his left.
  // When the black card rises he turns and points at it (point.png points right, so it is mirrored).
  {id: 'hook', start: 0.0, line: 'Black is your favourite color?', speak: 2.2, pose: 'idle', x: 960, light: 1.0, glow: true,
    poses: [{at: 1.2, pose: 'point', mirror: true}]},
  {id: 'secret', start: 3.1, line: 'I know your secret...', speak: 2.0, pose: 'think', x: 600, light: 1.0},
  {id: 'depressed', start: 5.8, line: "People think you're depressed.", speak: 2.1, pose: 'sad', x: 620, light: 1.0},
  {id: 'tired', start: 8.4, line: "You're not... you're just tired of explaining yourself.", speak: 4.1, pose: 'shrug', x: 700, light: 1.0,
    poses: [{at: 0.7, pose: 'idle'}]},
  {id: 'prove', start: 13.0, line: 'But first, let me prove I know you.', speak: 3.0, pose: 'point', x: 760, light: 1.0, cut: true},
  {id: 'observer', start: 17.5, line: 'You notice everything, but say very little.', speak: 3.2, pose: 'point', mirror: true, x: 1280, light: 1.0},
  {id: 'friends', start: 21.5, line: "You'd rather have two real friends than a hundred fake ones.", speak: 4.6, pose: 'happy', x: 1280, light: 1.0},
  {id: 'letgo', start: 27.5, line: "You don't chase people. If they leave... you let them.", speak: 4.4, pose: 'idle', x: 1280, light: 1.0,
    poses: [{atWord: 'let', pose: 'wave'}, {atWord: 'let', offset: 1.4, pose: 'idle'}]},
  {id: 'notclose', start: 32.9, line: "But that's not your secret. Not even close.", speak: 3.4, pose: 'think', x: 960, light: 0.85, cut: true},
  {id: 'strong', start: 37.4, line: "You've been strong for everyone for so long...", speak: 3.8, pose: 'hips', x: 760, light: 0.65},
  {id: 'nobody', start: 42.0, line: "that nobody asks if you're okay anymore.", speak: 3.2, pose: 'sad', x: 760, light: 0.6},
  {id: 'trust', start: 46.0, line: "When someone breaks your trust, you don't fight.", speak: 3.6, pose: 'think', x: 760, light: 0.6},
  {id: 'silent', start: 50.5, line: 'You just go silent.', speak: 1.8, pose: 'sad', x: 760, light: 0.55},
  {id: 'reveal', start: 53.2, line: 'And now... the secret.', speak: 2.7, pose: 'think', x: 960, light: 0.12, cut: true},
  {id: 'lonely', start: 56.9, line: "You feel lonely... even when you're surrounded by people.", speak: 4.2, pose: 'sad', x: 960, light: 0.35},
  {id: 'comment', start: 61.8, line: 'If I was right... comment 🖤', speak: 3.1, pose: 'happy', x: 960, light: 1.0, cut: true, glow: true},
];

/** Text and timing of the on-screen elements, per scene. */
export const UI = {
  hook: {
    // paint-fan of colour swatch cards
    swatches: [
      {name: 'RED', color: '#E63946'},
      {name: 'ORANGE', color: '#F4842D'},
      {name: 'YELLOW', color: '#FFD166'},
      {name: 'PURPLE', color: '#8E5CF7'},
      {name: 'PINK', color: '#FF7EB6'},
      {name: 'BLACK', color: '#0B0C14'},
    ],
    pivotX: 520, // bottom-centre pivot of the fan
    pivotY: 830,
    cardW: 110,
    cardH: 300,
    spread: 40, // degrees: cards go from -spread to +spread
    appearAt: 0.0,
    openStart: 0.3,
    openEnd: 1.0,
    pickAt: 1.2, // black card slides out
    pickRise: 120,
    pickScale: 1.15,
    dimTo: 0.4,
    badgeAt: 1.45,
    pill: 'FAVORITE COLOR',
    pillAt: 1.6,
    orbit: {rx: 270, ry: 85, cy: 640, secondsPerTurn: 6},
  },
  secret: {pill: 'SECRET', lockIn: 0.2, pillIn: 0.8, lockX: 1000, lockY: 560},
  depressed: {ghostsX: [1290, 1490], ghostsIn: 0.3, bubble: 'depressed?', bubbleIn: 0.9},
  tired: {
    card: 'ENERGY', cardIn: 0.0, drainFrom: 70, drainTo: 5, drainStart: 0.6, drainEnd: 4.0, redBelow: 30,
    pill: 'TIRED OF EXPLAINING', pillIn: 1.8, pillY: 690,
  },
  prove: {card: '3 SIGNS', cardIn: 0.2, numbersIn: [0.9, 1.6, 2.3]},
  described: {
    // one card shown across scenes observer -> friends -> letgo
    card: 'DESCRIBED AS', box: {x: 330, y: 300, w: 560, h: 320}, cardIn: 0.4,
    rows: ['OBSERVER', 'REAL FRIENDS ONLY', 'LETS PEOPLE GO'],
    rowIn: 0.6, // seconds after each scene start
    pill: 'PROOF', pillIn: 0.3,
  },
  friends: {ghostsX: [1560, 1770], ghostsIn: [1.0, 1.4], heartsIn: [1.8, 2.2]},
  letgo: {leaveOnWord: 'If', walkSeconds: 1.6},
  notclose: {lockIn: 0.3, shakeStart: 0.6, shakeSeconds: 1.0, pill: 'NOT EVEN CLOSE', pillIn: 1.4, pulseAt: 3.0, pillX: 1420, pillY: 430},
  strong: {ghostsX: [140, 316, 492], ghostsIn: [0.2, 0.5, 0.8], card: 'STRONG FOR EVERYONE', cardIn: 0.5, fillStart: 1.0, fillEnd: 3.4},
  nobody: {card: 'MESSAGES', cardIn: 0.2, bubble: 'are you okay?', received: '0 received', receivedIn: 1.6, ghostsTurnAt: 0.8},
  trust: {card: 'TRUST', cardIn: 0.0, dropStart: 1.0, dropEnd: 3.6, redBelow: 30},
  silent: {dotsIn: 0.3, dotsOut: 1.6, pill: 'SILENT', pillIn: 0.7},
  reveal: {lockIn: 0.3, openBeforeEnd: 0.7, lockX: 1250, lockY: 330, openX: 1330, openY: 430, openScale: 2, burst: 28},
  lonely: {ghostsX: [302, 497, 692, 1228, 1423, 1618], firstIn: 0.3, stagger: 0.35, pill: 'LONELY', pillIn: 0.6},
  comment: {heartIn: 0.2, heartSize: 220, heartY: 145, pill: 'COMMENT', pillIn: 0.8, pillX: 1240, pillY: 145, floatingHearts: 10},
} as const;

/** Music (public/music.mp3, optional) */
export const MUSIC = {
  volume: 0.15,
  softerFrom: 'strong' as SceneId, // music gets softer here
  softerVolume: 0.09,
  stopAt: 'lonely' as SceneId, // fade to silence at this scene's start (the reveal)
  stopFadeSeconds: 0.8,
  backAt: 'comment' as SceneId, // fade back in here
  backFadeSeconds: 0.6,
};

/** Layout constants */
export const LAYOUT = {
  floorLineY: 888,
  feetY: 880,
  characterHeight: Math.round(HEIGHT * 0.55), // ~594 px
  captionY: 985,
  moveFrames: 22, // walking between positions (always a short move on screen)
  introFrames: 10, // fade + pop at the very start
};

/** Nori's own glow (always on): soft aura behind, glowing outline, twinkling sparkles. */
export const NORI_GLOW = {
  // Nori glows by himself: a bright thin rim + a wide soft halo, gently pulsing
  strength: 1, // 0 = no glow, 1 = default, 1.5 = even stronger
  pulseSeconds: 2.4,
  backGlow: 0.1, // faint wide teal glow behind him (radius below)
  backGlowRadius: 600,
  sparkles: 12, // little twinkling stars around him
  sparkleSeconds: 1.6, // one twinkle cycle
};

/** Rig motion (degrees; + = clockwise on screen). */
export const RIG_MOTION = {
  transitionFrames: 10, // spring between gestures
  headSway: 3, headSwaySeconds: 4.5,
  armSwing: 3, armSwingSeconds: 3,
  blinkEvery: [3, 4] as [number, number], blinkFrames: 6,
  reactHop: 8, reactHeadTurn: 6, reactSeconds: 0.6,
  // gesture targets: upper = shoulder angle, fore = elbow bend (screen-left arm; the right arm is mirrored)
  point: {upper: 80, fore: 8, head: 6, wiggle: 5},
  happy: {upper: 72, fore: 62, wave: 18}, // elbows out to the side, forearms up
  wave: {upper: 72, fore: 68, wave: 18},
  think: {upper: -35, fore: -148, foreScale: 1.08, head: -8}, // elbow at the belly, hand under the chin
  sad: {upper: -5, fore: -8, head: 10, sink: 10, brightness: 0.85, breathSeconds: 4.2},
  shrug: {upper: 15, fore: 55},
  hips: {upper: 35, fore: -75}, // elbows out, hands on the hips
  walkSwing: 12,
};

/** Grey "other people" figures, made from Nori's idle.png silhouette. */
export const GHOSTS = {
  color: '#5F6996',
  opacity: 0.75,
  scale: 0.85, // of Nori's height
  minGap: 60, // px between a ghost and Nori, never less
};

/** Nori's figure width / height (from public/nori/idle.png) */
export const NORI_ASPECT = 561 / 1480;

/** Camera: slow push-in each scene; stronger push toward Nori on emotional lines. */
export const CAMERA = {
  push: 1.05, // every scene: 1.00 -> 1.05
  emotional: {depressed: 1.15, nobody: 1.15, silent: 1.15, lonely: 1.15, reveal: 1.2} as Partial<Record<SceneId, number>>,
  blendFrames: 15, // smooth hand-over between scenes without a cut
  focusY: 600, // zoom point for emotional push (keeps feet clear of the captions)
  revealFocusY: 660,
  shake: {px: 3, frames: 6}, // when the trust bar hits 0% and when the padlock shakes
  revealParticleSpeed: 0.25, // particles slow down in "And now... the secret"
};

/** All cards are drawn this much bigger (box + text). */
export const CARD_SCALE = 1.25;
