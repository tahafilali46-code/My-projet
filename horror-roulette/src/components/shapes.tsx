import React from 'react';
import {AbsoluteFill} from 'remotion';
import {H, W, clamp, ease, lerp, rand} from '../lib';
import {useT} from './fx';

/* ------------------------------------------------------------------ crows */

/** Single crow silhouette. flap in [-1, 1]. Drawn in a 200x120 box centred on (100, 60). */
export const CrowShape: React.FC<{flap: number; color?: string}> = ({flap, color = '#050506'}) => {
  const tipY = 60 - 52 * flap;
  const midY = 58 - 22 * flap;
  const wing = (dir: 1 | -1) => {
    const x = (v: number) => 100 + dir * v;
    return `M ${x(6)} 56 C ${x(30)} ${midY - 6}, ${x(55)} ${midY - 10}, ${x(96)} ${tipY}
            L ${x(84)} ${tipY + 8} L ${x(88)} ${tipY + 14} L ${x(72)} ${tipY + 16} L ${x(74)} ${tipY + 22}
            L ${x(56)} ${midY + 14} L ${x(54)} ${midY + 20} C ${x(36)} ${midY + 14}, ${x(20)} 66, ${x(6)} 66 Z`;
  };
  return (
    <svg viewBox="0 0 200 120" width="100%" height="100%" style={{overflow: 'visible'}}>
      <path d={wing(-1)} fill={color} />
      <path d={wing(1)} fill={color} />
      {/* body, head, beak, tail */}
      <ellipse cx="100" cy="62" rx="11" ry="20" fill={color} />
      <circle cx="100" cy="40" r="9" fill={color} />
      <path d="M 96 34 L 100 22 L 104 34 Z" fill={color} />
      <path d="M 92 78 L 100 100 L 108 78 Z" fill={color} />
    </svg>
  );
};

/** A flock bursting outward from (x, y) at time `at` (seconds, relative to parent). */
export const CrowBurst: React.FC<{
  x: number;
  y: number;
  at: number;
  count?: number;
  seed?: number;
  spread?: number;
  towardCamera?: number;
  rim?: string;
}> = ({x, y, at, count = 24, seed = 1, spread = 900, towardCamera = 1, rim}) => {
  const t = useT();
  const lt = t - at;
  if (lt < 0) return null;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const a = rand(i, seed) * Math.PI * 2;
        const sp = (0.35 + rand(i, seed + 1) * 0.65) * spread;
        const delay = rand(i, seed + 2) * 0.25;
        const k = Math.max(0, lt - delay);
        const p = 1 - Math.exp(-k * 1.6);
        const px = x + Math.cos(a) * sp * p + Math.sin(k * 3 + i) * 20;
        const py = y + Math.sin(a) * sp * p * 0.8 - k * 120;
        const size = (60 + rand(i, seed + 3) * 90) * (1 + towardCamera * k * 1.2) * clamp(k * 6);
        const flap = Math.sin(k * (16 + rand(i, seed + 4) * 8) + i);
        const op = clamp(1.6 - k * 0.6);
        if (size < 1 || op <= 0) return null;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: px - size / 2,
              top: py - size * 0.3,
              width: size,
              height: size * 0.6,
              opacity: op,
              transform: `rotate(${Math.cos(a) * 25}deg)`,
              filter: rim ? `drop-shadow(0 0 6px ${rim})` : k > 1.2 ? 'blur(2px)' : undefined,
            }}
          >
            <CrowShape flap={flap} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Crows circling around a centre (ambient). */
export const CrowOrbit: React.FC<{cx: number; cy: number; rx: number; ry: number; count?: number; seed?: number; size?: number; rim?: string}> = ({
  cx,
  cy,
  rx,
  ry,
  count = 7,
  seed = 2,
  size = 110,
  rim,
}) => {
  const t = useT();
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const sp = 0.35 + rand(i, seed) * 0.35;
        const a = t * sp + rand(i, seed + 1) * Math.PI * 2;
        const depth = Math.sin(a); // -1 behind .. 1 in front
        const x = cx + Math.cos(a) * rx * (0.7 + rand(i, seed + 2) * 0.5);
        const y = cy + depth * ry + Math.sin(t * 1.3 + i) * 40 + (rand(i, seed + 3) - 0.5) * 400;
        const s = size * (0.6 + 0.5 * (depth + 1) / 2) * (0.7 + rand(i, seed + 4) * 0.6);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - s / 2,
              top: y - s * 0.3,
              width: s,
              height: s * 0.6,
              zIndex: depth > 0 ? 5 : 0,
              opacity: 0.55 + 0.45 * (depth + 1) / 2,
              filter: rim ? `drop-shadow(0 0 5px ${rim})` : undefined,
              transform: `scaleX(${Math.cos(a) > 0 ? -1 : 1})`,
            }}
          >
            <CrowShape flap={Math.sin(t * 14 + i * 1.7)} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ human silhouette (the illusion) */
export const HumanSilhouette: React.FC<{height: number; glow?: string; opacity?: number; dissolve?: number}> = ({
  height,
  glow = 'rgba(120,170,255,0.8)',
  opacity = 1,
  dissolve = 0,
}) => {
  const w = height * 0.36;
  return (
    <div
      style={{
        width: w,
        height,
        opacity: opacity * (1 - dissolve),
        filter: `drop-shadow(0 0 ${height * 0.012}px ${glow}) blur(${dissolve * 8}px)`,
        transform: `scale(${1 + dissolve * 0.15})`,
      }}
    >
      <svg viewBox="0 0 200 560" width="100%" height="100%">
        <g fill="#07080b">
          <circle cx="100" cy="52" r="34" />
          <path d="M 86 82 L 114 82 L 118 104 L 82 104 Z" />
          <path d="M 44 112 Q 100 96 156 112 L 166 250 Q 160 270 150 272 L 146 300 L 54 300 L 50 272 Q 40 270 34 250 Z" />
          <path d="M 44 116 Q 28 190 30 286 L 44 290 Q 50 200 62 140 Z" />
          <path d="M 156 116 Q 172 190 170 286 L 156 290 Q 150 200 138 140 Z" />
          <path d="M 56 296 L 98 296 L 94 548 L 66 548 Z" />
          <path d="M 102 296 L 144 296 L 134 548 L 106 548 Z" />
          <ellipse cx="80" cy="552" rx="22" ry="8" />
          <ellipse cx="120" cy="552" rx="22" ry="8" />
        </g>
      </svg>
    </div>
  );
};

/* ------------------------------------------------------------------ first-person hands */
/** Viewer's right arm reaching up-left. `reach` 0..1 moves it in. */
export const ViewerArm: React.FC<{reach: number; tremble?: number}> = ({reach, tremble = 0}) => {
  const t = useT();
  const tx = lerp(reach, 0, 1, 420, 0, ease.out) + Math.sin(t * 40) * tremble;
  const ty = lerp(reach, 0, 1, 700, 0, ease.out) + Math.cos(t * 37) * tremble;
  return (
    <div style={{position: 'absolute', left: 520 + tx, top: 860 + ty, width: 700, height: 1200, transform: 'rotate(-10deg)', transformOrigin: '50% 100%', filter: 'brightness(0.62) contrast(1.1) drop-shadow(-4px -2px 6px rgba(150,190,255,0.35)) blur(0.8px)'}}>
      <svg viewBox="0 0 700 1200" width="100%" height="100%">
        <defs>
          <linearGradient id="skin" x1="0" x2="1">
            <stop offset="0" stopColor="#6f5a52" />
            <stop offset="0.55" stopColor="#3a2e2b" />
            <stop offset="1" stopColor="#161212" />
          </linearGradient>
          <linearGradient id="sleeve" x1="0" x2="1">
            <stop offset="0" stopColor="#3b4250" />
            <stop offset="1" stopColor="#0c0e12" />
          </linearGradient>
        </defs>
        {/* sleeve */}
        <path d="M 170 640 Q 350 600 520 650 L 600 1200 L 80 1200 Z" fill="url(#sleeve)" />
        {/* forearm */}
        <path d="M 230 660 Q 300 420 300 330 L 430 330 Q 440 440 470 660 Z" fill="url(#skin)" />
        {/* palm */}
        <path d="M 280 340 Q 270 250 300 200 L 440 196 Q 470 260 450 340 Z" fill="url(#skin)" />
        {/* fingers */}
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={298 + i * 36} y={70 + Math.abs(i - 1.4) * 22} width="32" height={150 - Math.abs(i - 1.2) * 18} rx="16" fill="url(#skin)" />
        ))}
        {/* thumb */}
        <path d="M 290 300 Q 230 260 220 190 Q 222 170 245 175 Q 270 230 310 250 Z" fill="url(#skin)" />
      </svg>
    </div>
  );
};

/** Itachi's hand grabbing the viewer's wrist from the left (black cloak sleeve, red lining, purple nails). */
export const GrabHand: React.FC<{p: number}> = ({p}) => {
  const tx = lerp(p, 0, 1, -700, 0, ease.expo);
  return (
    <div style={{position: 'absolute', left: 40 + tx, top: 1020, width: 900, height: 700, filter: 'brightness(0.75) blur(0.6px)'}}>
      <svg viewBox="0 0 900 700" width="100%" height="100%">
        <defs>
          <linearGradient id="pale" x1="0" x2="1">
            <stop offset="0" stopColor="#8d7f7a" />
            <stop offset="1" stopColor="#4b4040" />
          </linearGradient>
        </defs>
        <path d="M -40 300 Q 200 230 470 280 L 470 470 Q 200 520 -40 560 Z" fill="#050506" />
        <path d="M 440 276 L 478 282 L 478 474 L 440 470 Z" fill="#7a0d12" />
        <path d="M 470 300 Q 560 270 640 300 Q 690 340 680 420 Q 600 470 480 450 Z" fill="url(#pale)" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x={620 + i * 4} y={300 + i * 38} width="190" height="34" rx="17" fill="url(#pale)" />
            <rect x={785 + i * 4} y={304 + i * 38} width="22" height="26" rx="8" fill="#3d2347" />
          </g>
        ))}
        <path d="M 520 300 Q 600 230 700 250 Q 720 270 690 285 Q 610 280 560 330 Z" fill="url(#pale)" />
      </svg>
    </div>
  );
};

/* ------------------------------------------------------------------ Sharingan */
/** Extreme close-up of an eye. mode 0 = three tomoe, 1 = Mangekyo pinwheel (morph via `mk`). */
export const SharinganEye: React.FC<{spin: number; mk?: number; open?: number; glow?: number; tear?: number}> = ({
  spin,
  mk = 0,
  open = 1,
  glow = 1,
  tear = 0,
}) => {
  const lidTop = 540 - 270 * open;
  const lidBot = 540 + 210 * open;
  const eyePath = `M 120 560 Q 330 ${lidTop} 560 ${lidTop + 10} Q 820 ${lidTop + 30} 980 520 Q 760 ${lidBot} 540 ${lidBot} Q 300 ${lidBot - 10} 120 560 Z`;
  const tomoe = (k: number) => (
    <g key={k} transform={`rotate(${spin + k * 120} 540 540)`} opacity={1 - mk}>
      <circle cx="540" cy="412" r="30" fill="#060000" />
      <path d="M 568 404 Q 600 440 580 488 Q 590 440 540 430 Z" fill="#060000" />
    </g>
  );
  const blade = (k: number) => (
    <path
      key={k}
      transform={`rotate(${spin * 0.5 + k * 120} 540 540)`}
      d="M 540 540 Q 650 470 640 330 Q 700 430 640 560 Q 600 600 540 600 Z"
      fill="#050000"
      opacity={mk}
    />
  );
  return (
    <svg viewBox="0 0 1080 1080" width="100%" height="100%">
      <defs>
        <radialGradient id="skinEye" cx="50%" cy="50%" r="60%">
          <stop offset="0" stopColor="#3a2a28" />
          <stop offset="1" stopColor="#0a0707" />
        </radialGradient>
        <radialGradient id="iris" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ff2a2a" />
          <stop offset="0.7" stopColor="#d00010" />
          <stop offset="1" stopColor="#5a0006" />
        </radialGradient>
        <radialGradient id="sclera" cx="50%" cy="60%" r="60%">
          <stop offset="0" stopColor="#d8d0d0" />
          <stop offset="1" stopColor="#6d6262" />
        </radialGradient>
        <clipPath id="eyeClip">
          <path d={eyePath} />
        </clipPath>
        <filter id="irisGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>
      <rect width="1080" height="1080" fill="url(#skinEye)" />
      <g clipPath="url(#eyeClip)">
        <rect width="1080" height="1080" fill="url(#sclera)" />
        <circle cx="540" cy="540" r="250" fill="#ff1010" opacity={0.6 * glow} filter="url(#irisGlow)" />
        <circle cx="540" cy="540" r="230" fill="url(#iris)" />
        <circle cx="540" cy="540" r="230" fill="none" stroke="#1a0000" strokeWidth="16" />
        <circle cx="540" cy="540" r="128" fill="none" stroke="#2a0000" strokeWidth="5" opacity={1 - mk} />
        {[0, 1, 2].map(tomoe)}
        {[0, 1, 2].map(blade)}
        <circle cx="540" cy="540" r={48 + mk * 20} fill="#050000" />
        {mk > 0 && <circle cx="540" cy="540" r={40} fill="#c00010" opacity={mk} />}
        {mk > 0 && <circle cx="540" cy="540" r={22} fill="#050000" opacity={mk} />}
        <ellipse cx="470" cy="450" rx="40" ry="26" fill="#fff" opacity="0.55" />
        {/* lid shadow */}
        <rect x="0" y="0" width="1080" height={lidTop + 120} fill="#000" opacity="0.35" />
      </g>
      {/* lash lines */}
      <path d={`M 110 570 Q 330 ${lidTop - 14} 560 ${lidTop - 4} Q 830 ${lidTop + 16} 1000 500`} fill="none" stroke="#000" strokeWidth="34" strokeLinecap="round" />
      <path d={`M 150 572 Q 320 ${lidBot - 6} 540 ${lidBot + 4} Q 760 ${lidBot} 960 540`} fill="none" stroke="#000" strokeWidth="9" opacity="0.8" />
      <path d={`M 140 ${lidTop - 90} Q 540 ${lidTop - 190} 1000 ${lidTop - 60}`} fill="none" stroke="#000" strokeWidth="26" opacity="0.6" />
      {tear > 0 && (
        <path
          d={`M 210 590 Q 205 ${600 + tear * 300} 200 ${610 + tear * 420}`}
          stroke="#8a0008"
          strokeWidth="14"
          strokeLinecap="round"
          fill="none"
          opacity="0.9"
        />
      )}
    </svg>
  );
};

/* ------------------------------------------------------------------ Susanoo */
export const Susanoo: React.FC<{rise: number; pulse?: number}> = ({rise, pulse = 0}) => {
  const t = useT();
  const fl = (i: number, a = 14) => Math.sin(t * 6 + i * 1.3) * a;
  const stroke = '#ff3b1f';
  const fill = 'rgba(255,40,20,0.22)';
  const flames = Array.from({length: 26}).map((_, i) => {
    const a = (i / 26) * Math.PI * 2;
    const r = 470 + fl(i, 30);
    const x = 540 + Math.cos(a) * r * 0.95;
    const y = 900 + Math.sin(a) * r * 1.35;
    const h = 90 + 50 * Math.abs(Math.sin(t * 5 + i));
    return <path key={i} d={`M ${x - 26} ${y} Q ${x + fl(i + 3, 20)} ${y - h} ${x + 26} ${y} Z`} fill="rgba(255,70,30,0.35)" />;
  });
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity: clamp(rise * 1.4),
        transform: `translateY(${(1 - rise) * 700}px) scale(${0.85 + rise * 0.15})`,
      }}
    >
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        <defs>
          <filter id="susGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={14 + pulse * 10} result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g filter="url(#susGlow)">
        <ellipse cx="540" cy="880" rx="520" ry="720" fill="rgba(255,30,10,0.12)" />
        {flames}
        {/* shoulders / torso armour */}
        <path
          d="M 120 760 Q 220 560 540 540 Q 860 560 960 760 L 1000 1000 Q 860 940 790 1040 L 760 1500 L 320 1500 L 290 1040 Q 220 940 80 1000 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="10"
        />
        {/* ribcage */}
        <path d="M 540 640 L 540 1440" stroke={stroke} strokeWidth="16" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i} fill="none" stroke={stroke} strokeWidth="11" opacity={0.9}>
            <path d={`M 540 ${700 + i * 110} Q ${380 - i * 6} ${680 + i * 110} ${330 + i * 4} ${780 + i * 112}`} />
            <path d={`M 540 ${700 + i * 110} Q ${700 + i * 6} ${680 + i * 110} ${750 - i * 4} ${780 + i * 112}`} />
          </g>
        ))}
        {/* helmet / head with long nose and horns */}
        <path
          d="M 400 520 Q 390 300 540 250 Q 690 300 680 520 Q 610 560 540 560 Q 470 560 400 520 Z"
          fill="rgba(255,50,25,0.3)"
          stroke={stroke}
          strokeWidth="10"
        />
        <path d="M 520 400 L 540 520 L 560 400 Z" fill={stroke} opacity="0.8" />
        <path d={`M 420 300 Q 340 ${160 + fl(1)} 300 ${110 + fl(2)} Q 380 200 440 280`} fill={fill} stroke={stroke} strokeWidth="8" />
        <path d={`M 660 300 Q 740 ${160 + fl(3)} 780 ${110 + fl(4)} Q 700 200 640 280`} fill={fill} stroke={stroke} strokeWidth="8" />
        {/* eyes */}
        <path d="M 450 390 L 515 410 L 450 420 Z" fill="#fff5c0" />
        <path d="M 630 390 L 565 410 L 630 420 Z" fill="#fff5c0" />
        {/* arms */}
        <path d="M 120 780 Q 60 1000 150 1200 L 230 1180 Q 170 1000 230 820 Z" fill={fill} stroke={stroke} strokeWidth="9" />
        <path d="M 960 780 Q 1020 1000 930 1200 L 850 1180 Q 910 1000 850 820 Z" fill={fill} stroke={stroke} strokeWidth="9" />
        </g>
      </svg>
    </div>
  );
};

/** The Totsuka Blade: a long ethereal liquid-fire sword. len 0..1 extends it. */
export const TotsukaBlade: React.FC<{len: number}> = ({len}) => {
  const t = useT();
  const L = 1900 * len;
  const wav = (i: number) => Math.sin(t * 20 + i) * 10;
  const pts = Array.from({length: 12}).map((_, i) => {
    const y = (i / 11) * L;
    return {y, w: 120 * (1 - (i / 11) * 0.75) + wav(i)};
  });
  const d =
    `M ${-pts[0].w} 0 ` +
    pts.map((p) => `L ${-p.w} ${p.y}`).join(' ') +
    ` L 0 ${L + 60} ` +
    pts
      .slice()
      .reverse()
      .map((p) => `L ${p.w} ${p.y}`)
      .join(' ') +
    ' Z';
  return (
    <svg viewBox="-200 -100 400 2200" width="400" height="2200" style={{overflow: 'visible'}}>
      <defs>
        <filter id="bladeGlow" x="-100%" y="-10%" width="300%" height="120%">
          <feGaussianBlur stdDeviation="26" />
        </filter>
      </defs>
      <path d={d} fill="rgba(255,50,20,0.9)" filter="url(#bladeGlow)" />
      <path d={d} fill="rgba(255,90,50,0.55)" />
      <path d={d} fill="rgba(255,240,220,0.9)" transform="scale(0.35 1)" />
    </svg>
  );
};

/* ------------------------------------------------------------------ alarm clock (7-segment) */
const SEG: Record<string, number[]> = {
  '3': [0, 1, 2, 3, 6],
  '0': [0, 1, 2, 3, 4, 5],
  A: [0, 1, 2, 4, 5, 6],
  M: [],
};
const Digit: React.FC<{ch: string; x: number; on: string; off: string}> = ({ch, x, on, off}) => {
  const segs = SEG[ch] ?? [];
  const S = [
    `M ${x + 12} 10 h 76 l -10 14 h -56 Z`,
    `M ${x + 92} 14 l 8 10 v 70 l -10 10 l -10 -10 v -66 Z`,
    `M ${x + 90} 114 l 10 10 v 70 l -8 10 l -12 -14 v -66 Z`,
    `M ${x + 12} 218 h 76 l -10 -14 h -56 Z`,
    `M ${x + 8} 114 l 10 10 v 66 l -10 14 l -8 -10 v -70 Z`,
    `M ${x + 8} 14 l 10 14 v 66 l -10 10 l -8 -10 v -70 Z`,
    `M ${x + 14} 112 l 10 -8 h 52 l 10 8 l -10 8 h -52 Z`,
  ];
  return (
    <g>
      {S.map((d, i) => (
        <path key={i} d={d} fill={segs.includes(i) ? on : off} />
      ))}
    </g>
  );
};
export const AlarmClock: React.FC<{blink: boolean; flicker?: number}> = ({blink, flicker = 1}) => {
  const on = `rgba(255,30,30,${0.95 * flicker})`;
  const off = 'rgba(70,0,0,0.18)';
  return (
    <svg viewBox="0 0 720 360" width="100%" height="100%" style={{filter: `drop-shadow(0 0 ${18 * flicker}px rgba(255,0,0,0.9))`}}>
      <rect x="0" y="0" width="720" height="360" rx="40" fill="#111114" stroke="#2a2a30" strokeWidth="6" />
      <rect x="40" y="50" width="640" height="260" rx="14" fill="#060606" />
      <g transform="translate(60 66)">
        <Digit ch="3" x={0} on={on} off={off} />
        <g opacity={blink ? 1 : 0.15}>
          <circle cx="146" cy="70" r="11" fill={on} />
          <circle cx="146" cy="150" r="11" fill={on} />
        </g>
        <Digit ch="3" x={180} on={on} off={off} />
        <Digit ch="3" x={310} on={on} off={off} />
        <text x="450" y="210" fontFamily="Anton" fontSize="64" fill={on}>
          AM
        </text>
      </g>
    </svg>
  );
};

/* ------------------------------------------------------------------ procedural pine for the run */
export const Pine: React.FC<{h: number; color: string; snow?: string}> = ({h, color, snow = 'rgba(160,175,200,0.5)'}) => {
  const w = h * 0.45;
  const tiers = 7;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{overflow: 'visible'}}>
      <rect x={w / 2 - w * 0.04} y={h * 0.85} width={w * 0.08} height={h * 0.15} fill={color} />
      {Array.from({length: tiers}).map((_, i) => {
        const k = i / tiers;
        const y0 = h * k * 0.82;
        const y1 = y0 + h * (0.2 + 0.08 * k);
        const hw = w * (0.12 + 0.38 * k + 0.02);
        return (
          <g key={i}>
            <path d={`M ${w / 2} ${y0} L ${w / 2 - hw} ${y1} L ${w / 2} ${y1 - 12} L ${w / 2 + hw} ${y1} Z`} fill={color} />
            <path d={`M ${w / 2} ${y0 + 4} L ${w / 2 - hw * 0.5} ${y0 + (y1 - y0) * 0.5} L ${w / 2 + hw * 0.45} ${y0 + (y1 - y0) * 0.45} Z`} fill={snow} />
          </g>
        );
      })}
    </svg>
  );
};

export const FullCenter: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', ...style}}>{children}</AbsoluteFill>
);

export {W, H};
