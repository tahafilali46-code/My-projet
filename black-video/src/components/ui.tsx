/** Reusable on-screen elements: Card, Pill, CheckRow, Ghost, icons. */
import React from 'react';
import {interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CARD_SCALE, GHOSTS, LAYOUT, NORI_ASPECT} from '../script';
import {C, FONT} from '../theme';
import {NoriSvg} from './NoriSvg';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Opacity for an element that lives from `inF` to `outF` (fade out over 8 frames). */
export const useLife = (inF: number, outF: number, fadeIn = 6) => {
  const frame = useCurrentFrame();
  return Math.min(
    interpolate(frame, [inF, inF + fadeIn], [0, 1], clamp),
    interpolate(frame, [outF - 8, outF], [1, 0], clamp),
  );
};

// ---------- Card ----------

export const Card: React.FC<{
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  inF: number;
  outF: number;
  children?: React.ReactNode;
  scale?: number;
}> = ({title, x, y, w, h, inF, outF, children, scale}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useLife(inF, outF);
  if (frame < inF || frame >= outF) return null;
  const s = spring({frame: frame - inF, fps, config: {damping: 14, stiffness: 160}});
  // drawn CARD_SCALE bigger (box + text), around the same centre
  const k = scale ?? CARD_SCALE;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - (w * (k - 1)) / 2,
        top: y - (h * (k - 1)) / 2,
        width: w * k,
        height: h * k,
        opacity: op,
        transform: `translateY(${interpolate(s, [0, 1], [20, 0])}px) scale(${interpolate(s, [0, 1], [0.95, 1])})`,
      }}
    >
      <div
        style={{
          width: w,
          height: h,
          transform: `scale(${k})`,
          transformOrigin: '0 0',
          boxSizing: 'border-box',
          borderRadius: 18,
          border: `3px solid ${C.cardBorder}`,
          background: C.card,
          boxShadow: '0 20px 60px rgba(0,0,0,0.45)',
          fontFamily: FONT,
          padding: '26px 30px',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18}}>
          <div style={{width: 12, height: 12, borderRadius: 6, background: C.teal, boxShadow: `0 0 12px ${C.teal}`}} />
          <div style={{color: C.grey, fontWeight: 700, fontSize: 24, letterSpacing: 2, textTransform: 'uppercase'}}>{title}</div>
        </div>
        {children}
      </div>
    </div>
  );
};

// ---------- Pill ----------

export const Pill: React.FC<{
  text: string;
  x: number; // centre
  y: number; // centre
  inF: number;
  outF: number;
  color?: string;
  size?: number;
}> = ({text, x, y, inF, outF, color = C.teal, size = 34}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useLife(inF, outF, 4);
  if (frame < inF || frame >= outF) return null;
  const s = spring({frame: frame - inF, fps, config: {damping: 10, stiffness: 200}});
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${interpolate(s, [0, 1], [0.6, 1])})`,
        opacity: op,
        padding: `${size * 0.36}px ${size * 0.9}px`,
        borderRadius: 999,
        border: `3px solid ${color}`,
        background: 'rgba(8,9,26,0.75)',
        color: C.white,
        fontFamily: FONT,
        fontWeight: 800,
        fontSize: size,
        letterSpacing: 2,
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
        boxShadow: color === C.teal ? `0 0 24px rgba(61,214,196,0.25)` : undefined,
      }}
    >
      {text}
    </div>
  );
};

// ---------- CheckRow ----------

export const CheckRow: React.FC<{text: string; inF: number; icon?: React.ReactNode}> = ({text, inF, icon}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame < inF) return <div style={{height: 60, marginBottom: 12}} />;
  const s = spring({frame: frame - inF, fps, config: {damping: 14, stiffness: 160}});
  const circle = interpolate(frame, [inF + 4, inF + 16], [1, 0], clamp);
  const tick = interpolate(frame, [inF + 12, inF + 22], [1, 0], clamp);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: 60,
        marginBottom: 12,
        opacity: s,
        transform: `translateX(${interpolate(s, [0, 1], [-18, 0])}px)`,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
        {icon}
        <div style={{color: C.white, fontFamily: FONT, fontWeight: 700, fontSize: 38, letterSpacing: 1}}>{text}</div>
      </div>
      <svg width={56} height={56} viewBox="0 0 56 56">
        <circle cx={28} cy={28} r={24} fill="none" stroke={C.teal} strokeWidth={4}
          strokeDasharray={151} strokeDashoffset={151 * circle} transform="rotate(-90 28 28)" />
        <path d="M 17 29 L 25 37 L 40 20" fill="none" stroke={C.teal} strokeWidth={5} strokeLinecap="round"
          strokeLinejoin="round" strokeDasharray={36} strokeDashoffset={36 * tick} />
      </svg>
    </div>
  );
};

// ---------- Ghost ----------

/**
 * "Other people": Nori's idle.png silhouette tinted GHOSTS.color at GHOSTS.opacity,
 * no face, GHOSTS.scale of Nori's height. If `avoidX` (Nori's x) is given, the ghost
 * is pushed sideways so there is always at least GHOSTS.minGap px between them.
 */
export const Ghost: React.FC<{
  x: number;
  inF: number;
  outF: number;
  scale?: number;
  mirror?: boolean;
  files: string[];
  seed?: number;
  dim?: number; // extra brightness multiplier (e.g. when the stage is dark)
  hop?: boolean; // walking
  alpha?: number; // extra fade
  avoidX?: number;
  sink?: number; // px down (sad / sitting)
}> = ({x, inF, outF, scale = GHOSTS.scale, mirror, files, seed = 0, dim = 1, hop, alpha = 1, avoidX, sink = 0}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = useLife(inF, outF, 10);
  if (frame < inF || frame >= outF) return null;
  const h = LAYOUT.characterHeight * scale;
  const figureW = h * NORI_ASPECT;
  if (avoidX !== undefined) {
    const minDist = (LAYOUT.characterHeight * NORI_ASPECT) / 2 + figureW / 2 + GHOSTS.minGap;
    if (Math.abs(x - avoidX) < minDist) x = avoidX + Math.sign(x - avoidX || 1) * minDist;
  }
  const t = frame / fps;
  let y = 3 * Math.sin(2 * Math.PI * (t / 3.4) + seed * 1.7);
  if (hop) y -= 8 * Math.abs(Math.sin(2 * Math.PI * t));
  y += sink;
  const usePng = files.includes('nori/idle.png');
  const boxW = usePng ? figureW : (h * 300) / 400;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - boxW / 2,
        top: LAYOUT.feetY - h,
        width: boxW,
        height: h,
        opacity: op * alpha * GHOSTS.opacity,
        filter: dim < 1 ? `brightness(${dim})` : undefined,
        transform: `translateY(${y}px) ${mirror ? 'scaleX(-1)' : ''}`,
        transformOrigin: '50% 100%',
      }}
    >
      {usePng ? (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: GHOSTS.color,
            WebkitMaskImage: `url(${staticFile('nori/idle.png')})`,
            WebkitMaskSize: '100% 100%',
            WebkitMaskRepeat: 'no-repeat',
          }}
        />
      ) : (
        <NoriSvg pose="idle" silhouette={GHOSTS.color} uid={`ghost-${seed}`} />
      )}
    </div>
  );
};

// ---------- Icons ----------

export const Padlock: React.FC<{size: number; open?: number; glow?: number}> = ({size, open = 0, glow = 0.5}) => (
  <svg width={size} height={size * 1.2} viewBox="0 0 200 240" style={{overflow: 'visible', filter: `drop-shadow(0 0 ${18 + glow * 30}px rgba(61,214,196,${0.35 + glow * 0.5}))`}}>
    <g transform={`translate(${open * 30} ${-open * 34}) rotate(${-open * 14} 150 110)`}>
      <path d="M 50 110 L 50 72 A 50 50 0 0 1 150 72 L 150 110" fill="none" stroke={C.teal} strokeWidth={16} strokeLinecap="round" />
    </g>
    <rect x={22} y={104} width={156} height={124} rx={24} fill="rgba(16,19,38,0.95)" stroke={C.teal} strokeWidth={10} />
    <circle cx={100} cy={156} r={15} fill={C.teal} />
    <rect x={93} y={160} width={14} height={34} rx={7} fill={C.teal} />
  </svg>
);

export const Heart: React.FC<{size: number; fill: string; stroke?: string; strokeWidth?: number}> = ({size, fill, stroke, strokeWidth = 0}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{overflow: 'visible'}}>
    <path
      d="M 50 88 C 20 66 6 50 6 32 C 6 18 17 8 30 8 C 39 8 46 13 50 21 C 54 13 61 8 70 8 C 83 8 94 18 94 32 C 94 50 80 66 50 88 Z"
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </svg>
);

export const Bar: React.FC<{value: number; color: string; width: number}> = ({value, color, width}) => (
  <div style={{width, height: 34, borderRadius: 17, background: 'rgba(80,90,140,0.35)', border: `2px solid ${C.cardBorder}`, overflow: 'hidden'}}>
    <div style={{width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', borderRadius: 17, background: color, boxShadow: `0 0 18px ${color}`}} />
  </div>
);

export const BigNumber: React.FC<{text: string; color: string}> = ({text, color}) => (
  <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 72, color, fontVariantNumeric: 'tabular-nums', lineHeight: 1}}>{text}</div>
);
