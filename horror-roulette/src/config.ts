/**
 * ============================================================================
 *  HORROR ROULETTE: EVERYTHING YOU NEED TO CHANGE LIVES HERE
 * ============================================================================
 *
 *  Daily workflow: change `winner` (and `subtitle` if you want), then
 *      npm run preview   -> out/preview.mp4  (half size, fast)
 *      npm run render    -> out/final.mp4    (1080x1920, mastered audio)
 *
 *  Any field can also be overridden from the command line without editing:
 *      npx remotion render HorrorRoulette out/x.mp4 --props='{"winner":"Wendigo"}'
 */

export type CreatureInfo = {
  /** Must match the file name in public/creatures/ (without extension). */
  name: string;
  /** ISO 3166 alpha-2 country code for the little flag (see src/components/Flag.tsx). */
  country: string;
  /** Shown under the name at the end, e.g. "GERMAN FOLKLORE". */
  origin: string;
  /** Short epithet, e.g. "THE CHRISTMAS DEMON". */
  epithet: string;
  /** Optional display name if it differs from the file name. */
  displayName?: string;
};

export const config = {
  // ------------------------------------------------------------------------
  // THE TWO THINGS YOU CHANGE EVERY DAY
  // ------------------------------------------------------------------------
  /** Creature the reel lands on. */
  winner: 'Krampus',
  /** End-card subtitle. Leave empty ('') to use "<origin> · <epithet>" of the winner. */
  subtitle: 'GERMAN FOLKLORE · THE CHRISTMAS DEMON',

  /** Creature the reel ALMOST stops on. '' = picked automatically. */
  falseStop: '',

  // ------------------------------------------------------------------------
  // CREATURE LIBRARY
  // ------------------------------------------------------------------------
  creatures: [
    {name: 'Krampus', country: 'DE', origin: 'GERMAN FOLKLORE', epithet: 'THE CHRISTMAS DEMON'},
    {name: 'La Llorona', country: 'MX', origin: 'MEXICAN FOLKLORE', epithet: 'THE WEEPING WOMAN'},
    {name: 'Wendigo', country: 'CA', origin: 'ALGONQUIAN LEGEND', epithet: 'THE HUNGER THAT WALKS'},
    {name: 'Baba Yaga', country: 'RU', origin: 'SLAVIC FOLKLORE', epithet: 'THE BONE-LEGGED WITCH'},
    {name: 'Strigoi', country: 'RO', origin: 'ROMANIAN FOLKLORE', epithet: 'THE RESTLESS DEAD'},
    {name: 'Aswang', country: 'PH', origin: 'FILIPINO FOLKLORE', epithet: 'THE FLESH EATER'},
    {name: 'Kuchisake-onna', country: 'JP', origin: 'JAPANESE URBAN LEGEND', epithet: 'THE SLIT-MOUTHED WOMAN'},
    {name: 'Banshee', country: 'IE', origin: 'IRISH FOLKLORE', epithet: 'THE HERALD OF DEATH'},
    {name: 'Chupacabra', country: 'PR', origin: 'PUERTO RICAN LEGEND', epithet: 'THE GOAT SUCKER'},
    {name: 'Mothman', country: 'US', origin: 'WEST VIRGINIA LEGEND', epithet: 'THE OMEN OF DISASTER'},
    {name: 'El Cuco', country: 'ES', origin: 'SPANISH FOLKLORE', epithet: 'THE CHILD TAKER'},
    {name: 'Jorogumo', country: 'JP', origin: 'JAPANESE YOKAI', epithet: 'THE SPIDER BRIDE'},
  ] as CreatureInfo[],
  /** Also put creatures found in public/creatures/ but not listed above on the reel. */
  includeUnlistedCreatures: true,

  // ------------------------------------------------------------------------
  // TEXTS
  // ------------------------------------------------------------------------
  texts: {
    wait: 'WAIT...',
    stamp: 'UNLEASHED',
  },

  // ------------------------------------------------------------------------
  // TIMINGS (seconds)
  // ------------------------------------------------------------------------
  fps: 30,
  durationSec: 13,
  timings: {
    lever: 0.0, // clunk + small shake
    spinStart: 0.5,
    spinEnd: 5.5, // reel reaches the false stop
    creepStart: 6.2, // reel starts creeping to the winner
    lock: 6.8, // impact, red flash, cracks
    burst: 8.0, // creature bursts out of the window
    burstEnd: 9.0, // creature fills the screen
    stamp: 9.2, // "UNLEASHED" stamp slams in
    name: 9.9, // creature name
    subtitle: 10.6, // subtitle
  },

  // ------------------------------------------------------------------------
  // REEL
  // ------------------------------------------------------------------------
  reel: {
    /** How many tiles fly past during the spin (higher = faster). */
    spinTiles: 34,
    /** Tile width as a fraction of the window width (neighbours peek in). */
    tileWidth: 0.78,
    /** Where the false stop lands: 0 = centre of the wrong tile, 0.5 = its edge. */
    falseStopOffset: 0.3,
    /** Ease-out strength of the slow-down (2 = gentle, 4 = very long tail). */
    easeOutPower: 2.6,
    /** Max horizontal motion blur in px. */
    maxBlur: 70,
    /** Seed for the order of the tiles. Change to reshuffle. */
    seed: 'reel-1',
  },

  // ------------------------------------------------------------------------
  // CAMERA / LAYOUT
  // ------------------------------------------------------------------------
  camera: {
    /** Machine size: 1 = whole machine fits the frame. */
    machineFit: 1.0,
    /** At the end of the push-in the window covers this fraction of the frame width. */
    windowFillAtLock: 0.97,
    /** Vertical position of the window centre on screen at full push-in (0-1). */
    windowScreenY: 0.47,
  },

  // ------------------------------------------------------------------------
  // MACHINE OVERRIDES (normally auto-detected by scripts/prepare_assets.py)
  // Fractions of the machine image (0-1). Leave null to use the detection.
  // ------------------------------------------------------------------------
  machineOverrides: {
    window: null as null | {x: number; y: number; w: number; h: number},
    eyes: null as null | {x: number; y: number; r: number}[],
    candles: null as null | {x: number; y: number; r: number}[],
    buttons: null as null | {x: number; y: number; r: number}[],
  },

  // ------------------------------------------------------------------------
  // LOOK
  // ------------------------------------------------------------------------
  look: {
    red: '#ff1a1a',
    deepRed: '#8a0000',
    eyeColor: '#ff3b0a',
    grain: 0.32,
    scanlines: 0.22,
    vignette: 0.85,
    /** Random black-out flickers (each 2-3 frames). */
    flickers: 8,
    flickerSeed: 'flicker-1',
  },

  // ------------------------------------------------------------------------
  // AUDIO MIX (0-1 volumes before the final mastering pass)
  // ------------------------------------------------------------------------
  mix: {
    /** Overall headroom before mastering (keeps the raw mix from clipping). */
    master: 0.5,
    drone: 0.7,
    breath: 0.6,
    clunk: 0.55,
    tick: 0.5,
    heartbeat: 0.42,
    riser: 0.4,
    impact: 1.0,
    glass: 0.6,
    whoosh: 0.55,
    growl: 1.0,
    siren: 0.32,
    stamp: 0.75,
  },

  /** TikTok UI safe zones in px (text never goes there). */
  safe: {top: 150, bottom: 350, right: 150, left: 40},
};

export type Config = typeof config;
