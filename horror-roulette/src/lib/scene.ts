import {Easing, interpolate, random} from 'remotion';
import type {Config, CreatureInfo} from '../config';
import assets from '../generated/assets.json';

export const W = 1080;
export const H = 1920;

export type Rect = {x: number; y: number; w: number; h: number};
export type Spot = {x: number; y: number; r: number};

export type Creature = CreatureInfo & {
  image: string;
  cutout: string;
  video: string | null;
  aspect: number; // width / height
  bbox: Rect | null;
};

export type Scene = ReturnType<typeof buildScene>;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* --------------------------------------------------------------------------
 * smooth value noise (deterministic)
 * ------------------------------------------------------------------------ */
export const noise1 = (seed: string, t: number) => {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return lerp(random(`${seed}-${i}`), random(`${seed}-${i + 1}`), u) * 2 - 1;
};

/* --------------------------------------------------------------------------
 * scene builder: resolves config + detected assets into everything the
 * components need (all in frames / base-frame pixels).
 * ------------------------------------------------------------------------ */
export const buildScene = (cfg: Config) => {
  const fps = cfg.fps;
  const sec = (s: number) => Math.round(s * fps);
  const T = Object.fromEntries(Object.entries(cfg.timings).map(([k, v]) => [k, sec(v)])) as Record<
    keyof Config['timings'],
    number
  >;
  const durationInFrames = sec(cfg.durationSec);

  // ---- creatures ---------------------------------------------------------
  const files = new Map(assets.creatures.map((c) => [c.name.toLowerCase(), c]));
  const listed = new Set(cfg.creatures.map((c) => c.name.toLowerCase()));
  const infos: CreatureInfo[] = [
    ...cfg.creatures,
    ...(cfg.includeUnlistedCreatures
      ? assets.creatures
          .filter((c) => !listed.has(c.name.toLowerCase()))
          .map((c) => ({name: c.name, country: '', origin: 'ANCIENT LEGEND', epithet: ''}))
      : []),
  ];
  const creatures: Creature[] = infos
    .filter((c) => files.has(c.name.toLowerCase()))
    .map((c) => {
      const f = files.get(c.name.toLowerCase())!;
      return {
        ...c,
        image: f.image,
        cutout: f.cutout,
        video: f.video ?? null,
        aspect: f.width / f.height,
        bbox: f.bbox,
      };
    });
  if (creatures.length < 3) {
    throw new Error('Need at least 3 creatures with images in public/creatures/');
  }
  const byName = (n: string) => creatures.find((c) => c.name.toLowerCase() === n.toLowerCase());
  const winner = byName(cfg.winner);
  if (!winner) {
    throw new Error(
      `Winner "${cfg.winner}" not found. Available: ${creatures.map((c) => c.name).join(', ')}`,
    );
  }
  const others = creatures.filter((c) => c !== winner);
  const falseStop =
    (cfg.falseStop && byName(cfg.falseStop) !== winner && byName(cfg.falseStop)) ||
    others[Math.floor(random(`${cfg.reel.seed}-false-${winner.name}`) * others.length)];

  // ---- strip of tiles ----------------------------------------------------
  const finalIdx = Math.round(cfg.reel.spinTiles);
  const first = -3;
  const last = finalIdx + 3;
  const strip: Creature[] = [];
  let bag: Creature[] = [];
  let k = 0;
  for (let i = first; i <= last; i++) {
    const idx = i - first;
    if (i === finalIdx) {
      strip[idx] = winner;
      continue;
    }
    if (i === finalIdx - 1) {
      strip[idx] = falseStop;
      continue;
    }
    const banned = new Set<Creature>();
    for (let j = 1; j <= 2; j++) {
      if (strip[idx - j]) banned.add(strip[idx - j]);
    }
    // keep the winner (and false stop) out of the last stretch for surprise,
    // and avoid neighbours equal to the fixed tiles
    if (i > finalIdx - 8) {
      banned.add(winner);
      banned.add(falseStop);
    }
    if (i === finalIdx - 2 || i === finalIdx + 1) {
      banned.add(falseStop);
      banned.add(winner);
    }
    let pick: Creature | undefined;
    for (let tries = 0; tries < 40 && !pick; tries++) {
      if (bag.length === 0) {
        bag = [...creatures].sort(
          (a, b) => random(`${cfg.reel.seed}-${k}-${a.name}`) - random(`${cfg.reel.seed}-${k}-${b.name}`),
        );
        k++;
      }
      const c = bag.shift()!;
      if (!banned.has(c)) pick = c;
    }
    strip[idx] = pick ?? others[i % others.length];
  }
  const tileAt = (i: number) => strip[i - first];

  // ---- reel position (in tiles) -----------------------------------------
  const stopPos = finalIdx - 1 + cfg.reel.falseStopOffset;
  const N = 2000;
  const cum = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) {
    const u = (i - 0.5) / N;
    const ramp = clamp(u / 0.06);
    const v = ramp * ramp * (3 - 2 * ramp) * Math.pow(1 - u, cfg.reel.easeOutPower);
    cum[i] = cum[i - 1] + v;
  }
  const spinCurve = (u: number) => {
    const x = clamp(u) * N;
    const i = Math.floor(x);
    const f = x - i;
    const a = cum[i];
    const b = cum[Math.min(N, i + 1)];
    return (a + (b - a) * f) / cum[N];
  };
  const reelPos = (frame: number) => {
    if (frame <= T.spinStart) return 0;
    if (frame <= T.spinEnd) return stopPos * spinCurve((frame - T.spinStart) / (T.spinEnd - T.spinStart));
    if (frame <= T.creepStart) {
      // hold, with a tiny nervous lurch half-way
      const mid = (T.spinEnd + T.creepStart) / 2;
      const lurch = interpolate(frame, [mid, mid + 3, mid + 9], [0, 0.035, 0.02], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      return stopPos + lurch;
    }
    const from = stopPos + 0.02;
    if (frame <= T.lock) {
      const u = (frame - T.creepStart) / (T.lock - T.creepStart);
      const e = 0.25 * u + 0.75 * Math.pow(u, 3.2);
      return lerp(from, finalIdx, e);
    }
    // lock: small bounce back
    const d = frame - T.lock;
    return finalIdx + 0.05 * Math.exp(-d / 3) * Math.sin(d * 1.6);
  };
  const reelVel = (frame: number) => reelPos(frame + 0.5) - reelPos(frame - 0.5);

  // tick frames: pointer crosses a tile boundary
  const ticks: number[] = [];
  for (let f = T.spinStart; f <= T.lock + 2; f++) {
    if (Math.floor(reelPos(f) + 0.5) !== Math.floor(reelPos(f - 1) + 0.5)) ticks.push(f);
  }

  // ---- machine geometry --------------------------------------------------
  const m = assets.machine;
  const ov = cfg.machineOverrides;
  const winF: Rect = ov.window ?? m.window;
  const eyesF: Spot[] = ov.eyes ?? m.eyes;
  const candlesF: Spot[] = ov.candles ?? m.candles;
  const buttonsF: Spot[] = ov.buttons ?? m.buttons;
  const s0 = Math.min(W / m.width, H / m.height) * cfg.camera.machineFit;
  const mw = m.width * s0;
  const mh = m.height * s0;
  const mx = (W - mw) / 2;
  const my = (H - mh) / 2;
  const toBase = (p: Spot) => ({x: mx + p.x * mw, y: my + p.y * mh, r: p.r * mw});
  const win: Rect = {x: mx + winF.x * mw, y: my + winF.y * mh, w: winF.w * mw, h: winF.h * mh};
  const machine = {
    src: m.file,
    kind: m.kind as 'image' | 'video',
    rect: {x: mx, y: my, w: mw, h: mh},
    win,
    eyes: eyesF.map(toBase),
    candles: candlesF.map(toBase),
    buttons: buttonsF.map(toBase),
  };

  // ---- camera ------------------------------------------------------------
  // screen = (p - focus) * zoom + anchor
  const zMax = (cfg.camera.windowFillAtLock * W) / win.w;
  const winC = {x: win.x + win.w / 2, y: win.y + win.h / 2};
  const camera = (frame: number) => {
    const push = interpolate(frame, [0, T.lock], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.bezier(0.45, 0, 0.35, 1),
    });
    const after = interpolate(frame, [T.lock, T.burst], [0, 0.05], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const z = lerp(1, zMax, push) * (1 + after);
    const focus = {x: lerp(W / 2, winC.x, push), y: lerp(H / 2, winC.y, push)};
    const anchor = {x: W / 2, y: lerp(H / 2, H * cfg.camera.windowScreenY, push)};
    return {z, focus, anchor};
  };

  // ---- shake -------------------------------------------------------------
  const shakeAmp = (frame: number) => {
    const pulse = (at: number, amp: number, decay: number) =>
      frame >= at ? amp * Math.exp(-(frame - at) / decay) : 0;
    return (
      pulse(T.lever + 2, 14, 4) +
      pulse(T.lock, 55, 6) +
      pulse(T.burst, 40, 8) +
      pulse(T.stamp, 30, 4) +
      pulse(T.name, 18, 4) +
      // constant tremor while the creature is alive, growing
      (frame > T.lock ? interpolate(frame, [T.lock, T.burst, T.burstEnd], [2, 6, 3], {extrapolateRight: 'clamp'}) : 0) +
      // rumbling during the fastest part of the spin
      Math.abs(reelVel(frame)) * 4
    );
  };
  const shake = (frame: number) => {
    const a = shakeAmp(frame);
    return {
      x: noise1('sx', frame * 0.9) * a,
      y: noise1('sy', frame * 0.9 + 50) * a,
      r: noise1('sr', frame * 0.7) * a * 0.03,
    };
  };

  // ---- flickers ----------------------------------------------------------
  const flickers: {from: number; len: number; depth: number}[] = [];
  const nF = cfg.look.flickers;
  for (let i = 0; i < nF; i++) {
    const slot = (durationInFrames - sec(1)) / nF;
    const from = Math.round(sec(0.6) + slot * i + random(`${cfg.look.flickerSeed}-${i}`) * slot * 0.8);
    // never hide the lock or the text slams
    if ([T.lock, T.burst, T.stamp, T.name].some((t) => Math.abs(from - t) < 4)) continue;
    flickers.push({
      from,
      len: 2 + Math.round(random(`${cfg.look.flickerSeed}-l-${i}`)),
      depth: (0.82 + 0.15 * random(`${cfg.look.flickerSeed}-d-${i}`)) * (from > T.stamp ? 0.7 : 1),
    });
  }
  const flicker = (frame: number) => {
    const f = flickers.find((x) => frame >= x.from && frame < x.from + x.len);
    return f ? f.depth : 0;
  };

  // ---- spin "energy" (drives owl eyes / buttons speed) -------------------
  const energy = (frame: number) => clamp(Math.abs(reelVel(frame)) / 0.55);

  // tile geometry inside the window (base px)
  const tileW = win.w * cfg.reel.tileWidth;
  const tileH = win.h;

  const subtitle = cfg.subtitle || [winner.origin, winner.epithet].filter(Boolean).join(' · ');

  return {
    cfg,
    fps,
    T,
    sec,
    durationInFrames,
    creatures,
    winner,
    falseStop,
    finalIdx,
    first,
    last,
    tileAt,
    reelPos,
    reelVel,
    ticks,
    machine,
    camera,
    shake,
    flicker,
    flickers,
    energy,
    tileW,
    tileH,
    subtitle,
    grainFrames: assets.grainFrames,
    sfx: assets.sfx as Record<string, string>,
  };
};

/* --------------------------------------------------------------------------
 * geometry helpers
 * ------------------------------------------------------------------------ */
export const containRect = (aspect: number, box: Rect): Rect => {
  const bAspect = box.w / box.h;
  if (aspect > bAspect) {
    const h = box.w / aspect;
    return {x: box.x, y: box.y + (box.h - h) / 2, w: box.w, h};
  }
  const w = box.h * aspect;
  return {x: box.x + (box.w - w) / 2, y: box.y, w, h: box.h};
};

/** Image box inside a tile (local tile coords). Label band below. */
export const tileImageBox = (tileW: number, tileH: number): Rect => {
  const pad = tileW * 0.035;
  const labelH = tileH * 0.17;
  return {x: pad, y: pad, w: tileW - pad * 2, h: tileH - labelH - pad * 1.5};
};

export const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
});
