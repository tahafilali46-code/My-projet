import React, {useMemo} from 'react';
import {Easing, Img, interpolate, Loop, OffthreadVideo, random, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {
  containRect,
  H,
  lerpRect,
  noise1,
  tileImageBox,
  W,
  type Rect,
  type Scene,
} from '../lib/scene';

/* --------------------------------------------------------------------------
 * glass cracks (window-local px)
 * ------------------------------------------------------------------------ */
type Crack = {d: string; delay: number; width: number};

const makeCracks = (seed: string, cx: number, cy: number, w: number, h: number, rays: number, reach: number) => {
  const out: Crack[] = [];
  const ringPts: [number, number][][] = [];
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + random(`${seed}-a${i}`) * 0.5;
    const len = reach * (0.55 + random(`${seed}-l${i}`) * 0.8);
    const segs = 7 + Math.floor(random(`${seed}-s${i}`) * 5);
    let x = cx;
    let y = cy;
    let d = `M${x.toFixed(1)},${y.toFixed(1)}`;
    const pts: [number, number][] = [];
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const ang = a + (random(`${seed}-j${i}-${s}`) - 0.5) * 0.7;
      const step = (len / segs) * (0.6 + random(`${seed}-k${i}-${s}`) * 0.8);
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      d += ` L${x.toFixed(1)},${y.toFixed(1)}`;
      pts.push([x, y]);
      // small branches
      if (random(`${seed}-b${i}-${s}`) > 0.72 && t < 0.85) {
        const ba = ang + (random(`${seed}-ba${i}-${s}`) > 0.5 ? 0.8 : -0.8);
        const bl = step * (1 + random(`${seed}-bl${i}-${s}`) * 1.5);
        const bx = x + Math.cos(ba) * bl;
        const by = y + Math.sin(ba) * bl;
        const mx = x + Math.cos(ba + 0.3) * bl * 0.5;
        const my = y + Math.sin(ba + 0.3) * bl * 0.5;
        out.push({d: `M${x.toFixed(1)},${y.toFixed(1)} L${mx.toFixed(1)},${my.toFixed(1)} L${bx.toFixed(1)},${by.toFixed(1)}`, delay: 1 + t * 3, width: 1.6});
      }
    }
    ringPts.push(pts);
    out.push({d, delay: 0, width: 3.2 - random(`${seed}-w${i}`) * 1.2});
  }
  // concentric "spider web" rings connecting neighbouring rays
  for (const ringIdx of [1, 3, 5]) {
    for (let i = 0; i < rays; i++) {
      const p1 = ringPts[i][Math.min(ringIdx, ringPts[i].length - 1)];
      const p2 = ringPts[(i + 1) % rays][Math.min(ringIdx, ringPts[(i + 1) % rays].length - 1)];
      if (random(`${seed}-r${ringIdx}-${i}`) > 0.75) continue;
      const mx = (p1[0] + p2[0]) / 2 + (random(`${seed}-rm${ringIdx}-${i}`) - 0.5) * 18;
      const my = (p1[1] + p2[1]) / 2 + (random(`${seed}-rn${ringIdx}-${i}`) - 0.5) * 18;
      out.push({d: `M${p1[0].toFixed(1)},${p1[1].toFixed(1)} L${mx.toFixed(1)},${my.toFixed(1)} L${p2[0].toFixed(1)},${p2[1].toFixed(1)}`, delay: 2 + ringIdx * 0.6, width: 1.8});
    }
  }
  void w;
  void h;
  return out;
};

const CrackLayer: React.FC<{cracks: Crack[]; age: number; w: number; h: number; opacity: number}> = ({
  cracks,
  age,
  w,
  h,
  opacity,
}) => {
  if (age < 0) return null;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" style={{position: 'absolute', inset: 0, opacity}}>
      {[0, 1].map((pass) => (
        <g key={pass}>
          {cracks.map((c, i) => {
            const prog = interpolate(age, [c.delay, c.delay + 4], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            });
            if (prog <= 0) return null;
            return (
              <path
                key={i}
                d={c.d}
                pathLength={1}
                strokeDasharray={`${prog} 1`}
                fill="none"
                stroke={pass === 0 ? 'rgba(0,0,0,0.75)' : 'rgba(235,245,255,0.92)'}
                strokeWidth={pass === 0 ? c.width + 3 : c.width}
                strokeLinejoin="bevel"
                transform={pass === 0 ? 'translate(2,3)' : undefined}
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * the creature layer: alive in the tile -> bursts out -> fills the screen
 * ------------------------------------------------------------------------ */
export const Hero: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {T, machine, camera, tileW, tileH, reelPos, finalIdx, winner, cfg} = scene;
  const win = machine.win;

  const cracks1 = useMemo(
    () => makeCracks('crk1', win.w * 0.56, win.h * 0.4, win.w, win.h, 15, Math.max(win.w, win.h) * 0.75),
    [win.w, win.h],
  );
  const cracks2 = useMemo(
    () => makeCracks('crk2', win.w * 0.38, win.h * 0.62, win.w, win.h, 11, Math.max(win.w, win.h) * 0.55),
    [win.w, win.h],
  );
  const shards = useMemo(
    () =>
      Array.from({length: 34}, (_, i) => {
        const r = (k: string) => random(`shard-${i}-${k}`);
        const sx = r('x');
        const sy = r('y');
        const size = 30 + r('s') * 110;
        const pts = Array.from({length: 3 + Math.floor(r('n') * 2)}, (_, j) => {
          const a = (j / 4) * Math.PI * 2 + r(`a${j}`) * 1.2;
          const rr = size * (0.4 + r(`r${j}`) * 0.6);
          return [Math.cos(a) * rr, Math.sin(a) * rr];
        });
        return {sx, sy, pts, rot: (r('rot') - 0.5) * 40, spd: 0.7 + r('v') * 1.4, z: 1 + r('z') * 2.5};
      }),
    [],
  );

  if (frame < T.lock) return null;

  // ---- window rect on screen at time f --------------------------------
  const cam = camera(frame);
  const toScreen = (r: Rect): Rect => ({
    x: (r.x - cam.focus.x) * cam.z + cam.anchor.x,
    y: (r.y - cam.focus.y) * cam.z + cam.anchor.y,
    w: r.w * cam.z,
    h: r.h * cam.z,
  });
  const winS = toScreen(win);

  // winner image rect (base coords) following the reel's lock bounce
  const p = reelPos(frame);
  const tileX = win.x + win.w / 2 + (finalIdx - p) * tileW - tileW / 2;
  const box = tileImageBox(tileW, tileH);
  const inTile = containRect(winner.aspect, {x: tileX + box.x, y: win.y + box.y, w: box.w, h: box.h});

  // final full-screen rect: cover, centred on the creature's bbox
  const cover = (): Rect => {
    const hh = Math.max(H, W / winner.aspect) * 1.04;
    const ww = hh * winner.aspect;
    const bb = winner.bbox ?? {x: 0, y: 0, w: 1, h: 1};
    let x = W / 2 - (bb.x + bb.w / 2) * ww;
    x = Math.min(0, Math.max(W - ww, x));
    const y = (H - hh) / 2 - H * 0.04;
    return {x, y, w: ww, h: hh};
  };
  const full = cover();

  // ---- phase-dependent rect / motion ----------------------------------
  const alive = frame < T.burst;
  const aliveAge = frame - T.lock;
  let rect: Rect;
  let clip = true;
  if (alive) {
    const r = toScreen(inTile);
    // breathing + pushing against the glass
    const push = interpolate(frame, [T.lock, T.burst - 10, T.burst], [1, 1.08, 1.2], {
      extrapolateRight: 'clamp',
      easing: Easing.in(Easing.quad),
    });
    const breathe = 1 + 0.025 * Math.sin(aliveAge * 0.35);
    const s = push * breathe;
    rect = {x: r.x + (r.w * (1 - s)) / 2, y: r.y + (r.h * (1 - s)) / 2, w: r.w * s, h: r.h * s};
  } else {
    clip = false;
    const start = toScreen(inTile);
    const t = interpolate(frame, [T.burst, T.burstEnd], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const e = Easing.out(Easing.back(1.9))(t);
    rect = lerpRect(start, full, e);
    if (frame >= T.burstEnd) {
      // keep moving: slow push, sway
      const k = (frame - T.burstEnd) / scene.fps;
      const s = 1 + 0.035 * k + 0.012 * Math.sin(k * 3.1);
      const dx = noise1('sway-x', k * 0.9) * 22;
      const dy = noise1('sway-y', k * 0.7) * 16 - k * 6;
      rect = {
        x: full.x + (full.w * (1 - s)) / 2 + dx,
        y: full.y + (full.h * (1 - s)) / 2 + dy,
        w: full.w * s,
        h: full.h * s,
      };
    }
  }

  // twitches: sudden jerks with RGB split
  const twitchSeed = Math.floor(frame / 2);
  const twitching = random(`tw-${twitchSeed}`) > (alive ? 0.78 : 0.86);
  const jx = twitching ? (random(`twx-${twitchSeed}`) - 0.5) * (alive ? 26 : 60) : 0;
  const jy = twitching ? (random(`twy-${twitchSeed}`) - 0.5) * (alive ? 16 : 30) : 0;
  const split = twitching ? 10 + random(`tws-${twitchSeed}`) * 16 : 3;
  const rot = noise1('hero-rot', frame * 0.25) * (alive ? 1.5 : 2.2) + (twitching ? (random(`twr-${twitchSeed}`) - 0.5) * 4 : 0);

  const glowPulse = 0.6 + 0.4 * Math.sin(frame * 0.5);
  const creatureFilter = [
    `drop-shadow(${split}px 0 0 rgba(255,0,0,0.55))`,
    `drop-shadow(${-split}px 0 0 rgba(0,220,255,0.28))`,
    `drop-shadow(0 0 ${18 + 22 * glowPulse}px rgba(255,0,0,${alive ? 0.55 : 0.4}))`,
    `contrast(1.15) saturate(1.1) brightness(${alive ? 1.05 + 0.15 * glowPulse : 1.0})`,
  ].join(' ');

  const useVideo = !!winner.video;
  const creature = (
    <div
      style={{
        position: 'absolute',
        left: rect.x + jx - (clip ? winS.x : 0),
        top: rect.y + jy - (clip ? winS.y : 0),
        width: rect.w,
        height: rect.h,
        transform: `rotate(${rot}deg)`,
        filter: creatureFilter,
      }}
    >
      {useVideo ? (
        <Sequence from={T.lock} layout="none">
          <Loop durationInFrames={Math.round(scene.fps * 4)} layout="none">
            <OffthreadVideo
              src={staticFile(winner.video!)}
              muted
              style={{width: '100%', height: '100%', objectFit: 'cover', mixBlendMode: 'lighten'}}
            />
          </Loop>
        </Sequence>
      ) : (
        <Img src={staticFile(winner.cutout)} style={{width: '100%', height: '100%'}} />
      )}
    </div>
  );

  // ---- glass ----------------------------------------------------------
  const crackOpacity = alive ? 1 : interpolate(frame, [T.burst, T.burst + 3], [1, 0], {extrapolateRight: 'clamp'});
  const glass = (
    <div
      style={{
        position: 'absolute',
        left: winS.x,
        top: winS.y,
        width: winS.w,
        height: winS.h,
        pointerEvents: 'none',
      }}
    >
      <CrackLayer cracks={cracks1} age={frame - T.lock} w={win.w} h={win.h} opacity={crackOpacity} />
      <CrackLayer cracks={cracks2} age={frame - (T.burst - 14)} w={win.w} h={win.h} opacity={crackOpacity} />
      {/* impact white spot */}
      {alive && (
        <div
          style={{
            position: 'absolute',
            left: `${56 - 3}%`,
            top: `${40 - 4}%`,
            width: '6%',
            height: '8%',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,255,255,0.75), rgba(255,255,255,0.1) 50%, transparent 70%)',
            opacity: interpolate(aliveAge, [0, 2, 20], [0, 1, 0.55], {extrapolateRight: 'clamp'}),
          }}
        />
      )}
    </div>
  );

  // ---- shards when bursting -------------------------------------------
  const shardAge = frame - T.burst;
  const shardLayer =
    shardAge >= 0 && shardAge < 30 ? (
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {shards.map((s, i) => {
          const cx = winS.x + s.sx * winS.w;
          const cy = winS.y + s.sy * winS.h;
          const dx = cx - (winS.x + winS.w / 2);
          const dy = cy - (winS.y + winS.h / 2);
          const k = shardAge * s.spd;
          const scale = 1 + (k * s.z) / 6;
          const x = cx + dx * k * 0.11 + dx * (scale - 1) * 0.6;
          const y = cy + dy * k * 0.11 + dy * (scale - 1) * 0.6 + k * k * 0.35;
          const op = interpolate(shardAge, [0, 18, 30], [0.95, 0.6, 0]);
          return (
            <polygon
              key={i}
              points={s.pts.map(([px, py]) => `${px},${py}`).join(' ')}
              transform={`translate(${x},${y}) rotate(${s.rot * k}) scale(${scale})`}
              fill="rgba(200,220,255,0.14)"
              stroke="rgba(255,255,255,0.85)"
              strokeWidth={1.6}
              opacity={op}
            />
          );
        })}
      </svg>
    ) : null;

  return (
    <div style={{position: 'absolute', inset: 0}}>
      {clip ? (
        <div
          style={{
            position: 'absolute',
            left: winS.x,
            top: winS.y,
            width: winS.w,
            height: winS.h,
            overflow: 'hidden',
          }}
        >
          {creature}
        </div>
      ) : (
        creature
      )}
      {glass}
      {shardLayer}
      {/* red rim light around the creature during the final phase */}
      {!alive && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(ellipse at 50% 40%, transparent 40%, ${cfg.look.deepRed}55 85%)`,
            mixBlendMode: 'multiply',
          }}
        />
      )}
    </div>
  );
};
