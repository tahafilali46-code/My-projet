/**
 * SOUND EFFECTS: every sound, when it plays and how loud. Edit volumes here.
 *
 * Files: public/sfx/<name>.mp3 (your own) is used first; otherwise the generated
 * public/sfx/<name>.wav (python scripts/make_sfx.py).
 * Times follow the same settings as the visuals (UI in script.ts), so moving an
 * element in script.ts moves its sound too.
 */
import {FPS, SceneId, UI} from './script';
import {Timeline} from './timeline';

export type SfxName =
  | 'pop' | 'whoosh' | 'ding' | 'click' | 'tick' | 'swoosh_soft'
  | 'glitch' | 'heartbeat' | 'unlock' | 'sparkle' | 'drop' | 'rain' | 'crack';

/** Extra gain on ALL sound effects, in dB (+8 dB = x2.5). */
export const SFX_GAIN_DB = 8;
export const sfxGain = Math.pow(10, SFX_GAIN_DB / 20);

/** Volume for each kind of event (before SFX_GAIN_DB). Voiceover is always 1.0. */
export const VOL = {
  cardPop: 0.35,
  pillPop: 0.35,
  numberPop: 0.25,
  check: 0.4,
  cut: 0.5,
  move: 0.25,
  fanCard: 0.25,
  blackRise: 0.45,
  badge: 0.4,
  padlockAppear: 0.5,
  batteryTick: 0.15,
  padlockShake: 0.4,
  zeroReceived: 0.35,
  trustDrop: 0.45,
  unlock: 0.6,
  heartbeat: 0.5,
  finalHeart: 0.5,
};

/** Sound lengths in seconds (used for music ducking). */
export const SFX_SECONDS: Record<SfxName, number> = {
  pop: 0.06, whoosh: 0.35, ding: 0.8, click: 0.015, tick: 0.008, swoosh_soft: 0.25,
  glitch: 0.12, heartbeat: 0.42, unlock: 0.65, sparkle: 0.3, drop: 0.4, rain: 2.2, crack: 0.35,
};

export const MIN_GAP_FRAMES = 3; // no two sounds start closer than this
export const DUCK = {threshold: 0.5, musicVolume: 0.08, fadeFrames: 4};

export type SfxEvent = {frame: number; name: SfxName; volume: number; label: string};

export const sfxFile = (name: SfxName, files: string[]) =>
  files.includes(`sfx/${name}.mp3`) ? `sfx/${name}.mp3` : files.includes(`sfx/${name}.wav`) ? `sfx/${name}.wav` : null;

export const buildSfx = (tl: Timeline): SfxEvent[] => {
  const at = (id: SceneId, seconds = 0) => tl.byId[id].from + Math.round(seconds * FPS);
  const ev: SfxEvent[] = [];
  const add = (frame: number, name: SfxName, volume: number, label: string) => ev.push({frame, name, volume, label});

  // --- scene 1: colour fan ---
  const h = UI.hook;
  h.swatches.forEach((sw, i) =>
    add(at('hook', h.openStart + (i * (h.openEnd - h.openStart)) / h.swatches.length), 'tick', VOL.fanCard, `fan card ${sw.name}`),
  );
  add(at('hook', h.pickAt), 'sparkle', VOL.blackRise, 'black card rises');
  add(at('hook', h.badgeAt), 'pop', VOL.badge, 'heart badge');
  add(at('hook', h.pillAt), 'pop', VOL.pillPop, 'pill FAVORITE COLOR');

  // --- scene 2 ---
  add(at('secret', UI.secret.lockIn), 'click', VOL.padlockAppear, 'padlock appears');
  add(at('secret', UI.secret.pillIn), 'pop', VOL.pillPop, 'pill SECRET');

  // --- scene 3 ---
  add(at('depressed', UI.depressed.bubbleIn), 'pop', VOL.cardPop, 'bubble depressed?');

  // --- scene 4: battery ---
  const tr = UI.tired;
  add(at('tired', tr.cardIn), 'pop', VOL.cardPop, 'card ENERGY');
  for (let s = tr.drainStart; s < tr.drainEnd; s += 0.25) add(at('tired', s), 'tick', VOL.batteryTick, 'battery tick');
  add(at('tired', tr.pillIn), 'pop', VOL.pillPop, 'pill TIRED OF EXPLAINING');

  // --- scene 5 ---
  add(at('prove', UI.prove.cardIn), 'pop', VOL.cardPop, 'card 3 SIGNS');
  UI.prove.numbersIn.forEach((s, i) => add(at('prove', s), 'pop', VOL.numberPop, `number ${i + 1}`));

  // --- scenes 6-8: described-as card + checks ---
  const d = UI.described;
  add(at('observer', d.pillIn), 'pop', VOL.pillPop, 'pill PROOF');
  add(at('observer', d.cardIn - 0.2), 'pop', VOL.cardPop, 'card DESCRIBED AS');
  (['observer', 'friends', 'letgo'] as SceneId[]).forEach((id, i) =>
    add(at(id, d.rowIn) + 12, 'tick', VOL.check, `check ${d.rows[i]}`),
  );

  // --- scene 9 ---
  const nc = UI.notclose;
  add(at('notclose', nc.shakeStart), 'glitch', VOL.padlockShake, 'padlock shakes');
  add(at('notclose', nc.pillIn), 'pop', VOL.pillPop, 'pill NOT EVEN CLOSE');

  // --- scenes 10-12 ---
  add(at('strong', UI.strong.cardIn), 'pop', VOL.cardPop, 'card STRONG FOR EVERYONE');
  add(at('nobody', UI.nobody.cardIn), 'pop', VOL.cardPop, 'card MESSAGES');
  add(at('nobody', UI.nobody.receivedIn), 'drop', VOL.zeroReceived, '0 received');
  add(at('trust', UI.trust.cardIn), 'pop', VOL.cardPop, 'card TRUST');
  add(at('trust', UI.trust.dropEnd - 0.35), 'drop', VOL.trustDrop, 'trust falls to 0%');

  // --- scene 13 ---
  add(at('silent', UI.silent.dotsIn), 'pop', VOL.cardPop, 'bubble ...');
  add(at('silent', UI.silent.pillIn), 'pop', VOL.pillPop, 'pill SILENT');

  // --- scene 14: padlock opens ---
  add(tl.byId.reveal.to - Math.round(UI.reveal.openBeforeEnd * FPS), 'unlock', VOL.unlock, 'padlock opens');

  // --- scene 15: slow heartbeat x2 after the music stops ---
  add(at('lonely', 0.5), 'heartbeat', VOL.heartbeat, 'heartbeat 1');
  add(at('lonely', 1.9), 'heartbeat', VOL.heartbeat, 'heartbeat 2');
  add(at('lonely', UI.lonely.pillIn), 'pop', VOL.pillPop, 'pill LONELY');

  // --- scene 16 ---
  add(at('comment', UI.comment.heartIn), 'ding', VOL.finalHeart, 'black heart');
  add(at('comment', UI.comment.pillIn), 'pop', VOL.pillPop, 'pill COMMENT');

  // --- every BlurCut: whoosh as the outgoing frame starts to blur ---
  tl.cuts.forEach((c) => add(Math.max(0, c - 6), 'whoosh', VOL.cut, 'cut'));

  // --- Nori changes position (short on-screen move) ---
  tl.scenes.forEach((s, i) => {
    if (i > 0 && !s.cut && tl.scenes[i - 1].x !== s.x) add(s.from, 'swoosh_soft', VOL.move, `Nori moves (${s.id})`);
  });

  // keep at least MIN_GAP_FRAMES between sound starts (later one is pushed back)
  ev.sort((a, b) => a.frame - b.frame);
  for (let i = 1; i < ev.length; i++) {
    if (ev[i].frame < ev[i - 1].frame + MIN_GAP_FRAMES) ev[i].frame = ev[i - 1].frame + MIN_GAP_FRAMES;
  }
  return ev.filter((e) => e.frame < tl.total);
};

/** Music multiplier: duck to DUCK.musicVolume while a loud effect (>= threshold) plays. */
export const duckedMusic = (events: SfxEvent[], frame: number, base: number): number => {
  let duck = 0;
  for (const e of events) {
    if (e.volume < DUCK.threshold) continue;
    const end = e.frame + Math.ceil(SFX_SECONDS[e.name] * FPS);
    if (frame >= e.frame - DUCK.fadeFrames && frame <= end + DUCK.fadeFrames) {
      const inAmt = Math.min(1, (frame - (e.frame - DUCK.fadeFrames)) / DUCK.fadeFrames);
      const outAmt = Math.min(1, (end + DUCK.fadeFrames - frame) / DUCK.fadeFrames);
      duck = Math.max(duck, Math.min(inAmt, outAmt));
    }
  }
  const ducked = Math.min(base, DUCK.musicVolume);
  return base + (ducked - base) * duck;
};
