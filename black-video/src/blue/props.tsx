/** Props and small illustrations for the Blue video. */
import React from 'react';
import {interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {BLUE, LIGHT_BLUE} from '../blueScript';
import {C, FONT} from '../theme';
import {Heart, Pill} from '../components/ui';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const At: React.FC<{x: number; y: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({x, y, style, children}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', ...style}}>{children}</div>
);

/** pop-in scale (spring) and fade-out for an element living from inF to outF */
export const usePop = (inF: number, outF: number, stiffness = 200) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame < inF || frame >= outF) return {on: false, s: 0, op: 0};
  const s = spring({frame: frame - inF, fps, config: {damping: 11, stiffness}});
  const op = Math.min(interpolate(frame, [inF, inF + 5], [0, 1], clamp), interpolate(frame, [outF - 8, outF], [1, 0], clamp));
  return {on: true, s, op};
};

// ---------------- icons ----------------

export const Icon: React.FC<{kind: 'wave' | 'shield' | 'anchor' | 'bolt' | 'star' | 'moon'; size?: number; color?: string}> = ({kind, size = 40, color = BLUE}) => {
  const st = {fill: 'none', stroke: color, strokeWidth: 7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{overflow: 'visible', filter: `drop-shadow(0 0 6px ${color})`}}>
      {kind === 'wave' && (
        <>
          <path d="M 8 40 Q 22 26 36 40 T 64 40 T 92 40" {...st} />
          <path d="M 8 64 Q 22 50 36 64 T 64 64 T 92 64" {...st} opacity={0.7} />
        </>
      )}
      {kind === 'shield' && <path d="M 50 8 L 86 22 L 82 56 Q 76 82 50 94 Q 24 82 18 56 L 14 22 Z" {...st} />}
      {kind === 'anchor' && (
        <>
          <circle cx={50} cy={18} r={9} {...st} />
          <path d="M 50 27 L 50 90 M 30 44 L 70 44 M 14 62 Q 18 88 50 90 Q 82 88 86 62" {...st} />
        </>
      )}
      {kind === 'bolt' && <path d="M 58 4 L 22 56 L 48 56 L 38 96 L 80 40 L 52 40 Z" fill={color} stroke="none" />}
      {kind === 'star' && <path d="M 50 4 Q 56 44 96 50 Q 56 56 50 96 Q 44 56 4 50 Q 44 44 50 4 Z" fill={color} stroke="none" />}
      {kind === 'moon' && <path d="M 64 8 A 44 44 0 1 0 92 70 A 36 36 0 1 1 64 8 Z" fill={color} stroke="none" />}
    </svg>
  );
};

// ---------------- colour fan (scene 1) ----------------

export const ColorFan: React.FC<{
  swatches: readonly {name: string; color: string}[];
  pivotX: number;
  pivotY: number;
  openF: number;
  openEndF: number;
  pickF: number;
  badgeF: number;
  outF: number;
}> = ({swatches, pivotX, pivotY, openF, openEndF, pickF, badgeF, outF}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame >= outF) return null;
  const n = swatches.length;
  const W = 110;
  const Hh = 300;
  const DROP = 60;
  const life = interpolate(frame, [outF - 10, outF], [1, 0], clamp) * interpolate(frame, [0, 8], [0, 1], clamp);
  const open = spring({frame: frame - openF, fps, durationInFrames: Math.max(8, openEndF - openF), config: {damping: 13, stiffness: 120}});
  const pick = spring({frame: frame - pickF, fps, config: {damping: 14, stiffness: 140}});
  const badge = frame < badgeF ? 0 : spring({frame: frame - badgeF, fps, config: {damping: 8, stiffness: 220}});
  const dim = interpolate(frame, [pickF, pickF + 10], [1, 0.4], clamp);
  const t = frame / fps;
  const turn = (t / 6) * Math.PI * 2;
  const pickedCY = pivotY - 120 - (Hh * 1.15) / 2;
  return (
    <>
      <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: life * interpolate(frame, [openF, openF + 15], [0, 1], clamp)}}>
        <g transform={`rotate(${-10 + 6 * Math.sin(turn / 2)} ${pivotX} 640)`}>
          <ellipse cx={pivotX} cy={640} rx={270} ry={85} fill="none" stroke={C.teal} strokeOpacity={0.45} strokeWidth={2} strokeDasharray="6 10" strokeDashoffset={-t * 30} />
          <circle cx={pivotX + 270 * Math.cos(turn)} cy={640 + 85 * Math.sin(turn)} r={6} fill={C.teal} />
        </g>
      </svg>
      <div style={{position: 'absolute', left: pivotX - 260, top: pickedCY - 260, width: 520, height: 520, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(79,163,255,0.6) 0%, rgba(79,163,255,0.15) 40%, rgba(79,163,255,0) 68%)',
        opacity: pick * (0.5 + 0.2 * Math.sin(t * Math.PI * 1.4)) * life}} />
      {swatches.map((sw, i) => {
        const isPick = i === n - 1;
        let rot = (-40 + (80 * i) / (n - 1)) * open;
        let lift = 0;
        let sc = 1;
        if (isPick) {
          rot = interpolate(pick, [0, 1], [rot, 0]);
          lift = 120 * pick;
          sc = interpolate(pick, [0, 1], [1, 1.15]);
        }
        return (
          <div key={sw.name} style={{position: 'absolute', left: pivotX - W / 2, top: pivotY - Hh, width: W, height: Hh,
            transformOrigin: `50% calc(100% + ${DROP}px)`, transform: `translateY(${-lift}px) rotate(${rot}deg) scale(${sc})`,
            opacity: (isPick ? 1 : dim) * life, zIndex: isPick && pick > 0.05 ? 20 : i}}>
            <div style={{width: '100%', height: '100%', borderRadius: 16, overflow: 'hidden', boxSizing: 'border-box',
              background: `linear-gradient(160deg, rgba(255,255,255,0.2), rgba(255,255,255,0) 40%), ${sw.color}`,
              border: '3px solid rgba(255,255,255,0.25)', boxShadow: '0 12px 30px rgba(0,0,0,0.55)'}}>
              <div style={{height: 34, background: '#F4F5FA', display: 'flex', alignItems: 'center', justifyContent: isPick ? 'center' : 'flex-start',
                paddingLeft: isPick ? 0 : 9, fontFamily: FONT, fontWeight: 800, fontSize: 13, letterSpacing: 1, color: '#1A1D33'}}>{sw.name}</div>
            </div>
            {isPick && badge > 0 && (
              <div style={{position: 'absolute', right: -20, top: -20, width: 46, height: 46, borderRadius: 23, background: C.teal,
                border: '3px solid #08091A', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${badge})`,
                boxShadow: '0 0 16px rgba(61,214,196,0.7)'}}>
                <Heart size={22} fill="#FFFFFF" />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};

// ---------------- glowing water drop ----------------

export const Drop: React.FC<{size?: number; glow?: number}> = ({size = 70, glow = 1}) => (
  <svg width={size} height={size * 1.3} viewBox="0 0 100 130" style={{overflow: 'visible', filter: `drop-shadow(0 0 ${12 * glow}px ${BLUE}) drop-shadow(0 0 ${28 * glow}px rgba(79,163,255,0.7))`}}>
    <defs>
      <radialGradient id="dropg" cx="38%" cy="62%" r="70%">
        <stop offset="0%" stopColor="#DFF0FF" />
        <stop offset="45%" stopColor={LIGHT_BLUE} />
        <stop offset="100%" stopColor={BLUE} />
      </radialGradient>
    </defs>
    <path d="M 50 4 C 62 30 92 58 92 84 A 42 42 0 0 1 8 84 C 8 58 38 30 50 4 Z" fill="url(#dropg)" />
    <ellipse cx={36} cy={82} rx={9} ry={16} fill="#FFFFFF" opacity={0.6} transform="rotate(-20 36 82)" />
  </svg>
);

// ---------------- speech bubble ----------------

export const Bubble: React.FC<{text: string; color?: string; size?: number; italic?: boolean; tail?: 'down' | 'left'}> = ({text, color = C.white, size = 34, italic, tail = 'down'}) => (
  <div style={{position: 'relative', padding: `${size * 0.35}px ${size * 0.7}px`, borderRadius: size * 0.7, background: C.card,
    border: `3px solid ${C.cardBorder}`, boxShadow: '0 10px 30px rgba(0,0,0,0.5)', fontFamily: FONT, fontWeight: 700, fontSize: size,
    fontStyle: italic ? 'italic' : 'normal', color, whiteSpace: 'nowrap'}}>
    {text}
    <div style={{position: 'absolute', left: tail === 'down' ? '50%' : 18, bottom: -15, width: 24, height: 24, background: '#101326',
      borderRight: `3px solid ${C.cardBorder}`, borderBottom: `3px solid ${C.cardBorder}`, transform: 'translateX(-50%) rotate(45deg)'}} />
  </div>
);

// ---------------- panels: sea, rain, night sky ----------------

export const Panel: React.FC<{kind: 'sea' | 'rain' | 'night'; w?: number; h?: number}> = ({kind, w = 300, h = 190}) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const bg = kind === 'sea' ? 'linear-gradient(180deg, #8FD3FF 0%, #3A8BE0 55%, #1D5FB0 100%)'
    : kind === 'rain' ? 'linear-gradient(180deg, #3B4D72 0%, #22305A 100%)'
      : 'linear-gradient(180deg, #0A1130 0%, #1B2A5E 100%)';
  return (
    <div style={{width: w, height: h, borderRadius: 20, overflow: 'hidden', position: 'relative', background: bg,
      border: `3px solid ${C.cardBorder}`, boxShadow: '0 14px 40px rgba(0,0,0,0.5), 0 0 24px rgba(79,163,255,0.25)'}}>
      <svg width={w} height={h} style={{position: 'absolute', inset: 0}}>
        {kind === 'sea' && [0, 1, 2].map((k) => {
          const yy = h * (0.5 + k * 0.16);
          const shift = ((t * (30 + k * 12)) % 80);
          let d = `M ${-80 + shift} ${yy}`;
          for (let x = -80; x < w + 80; x += 40) d += ` q 20 ${-12 + k * 2} 40 0`;
          return <path key={k} d={d} fill="none" stroke={k === 0 ? '#FFFFFF' : LIGHT_BLUE} strokeOpacity={0.9 - k * 0.2} strokeWidth={5} strokeLinecap="round" />;
        })}
        {kind === 'sea' && <circle cx={w * 0.78} cy={h * 0.22} r={18} fill="#FFF3C4" opacity={0.9} />}
        {kind === 'rain' && (
          <>
            <ellipse cx={w * 0.35} cy={h * 0.2} rx={70} ry={28} fill="#5B6E96" />
            <ellipse cx={w * 0.6} cy={h * 0.18} rx={80} ry={32} fill="#687CA6" />
            {new Array(16).fill(0).map((_, i) => {
              const x0 = (i * 37) % w;
              const y0 = (((t * 260 + i * 53) % (h + 40)) - 20);
              return <line key={i} x1={x0} y1={y0} x2={x0 - 6} y2={y0 + 18} stroke={LIGHT_BLUE} strokeWidth={3} strokeLinecap="round" opacity={0.85} />;
            })}
          </>
        )}
        {kind === 'night' && new Array(14).fill(0).map((_, i) => {
          const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * (1.5 + (i % 4) * 0.5) + i));
          return <circle key={i} cx={(i * 71) % w} cy={12 + ((i * 47) % (h - 30))} r={1.6 + (i % 3)} fill="#FFFFFF" opacity={tw} />;
        })}
      </svg>
      {kind === 'night' && (
        <div style={{position: 'absolute', right: 34, top: 26}}>
          <Icon kind="moon" size={70} color="#FFE7A3" />
        </div>
      )}
    </div>
  );
};

// ---------------- light rain over the whole frame ----------------

export const RainOverlay: React.FC<{inF: number; outF: number}> = ({inF, outF}) => {
  const frame = useCurrentFrame();
  if (frame < inF || frame >= outF) return null;
  const op = Math.min(interpolate(frame, [inF, inF + 10], [0, 1], clamp), interpolate(frame, [outF - 12, outF], [1, 0], clamp));
  const t = (frame - inF) / 30;
  return (
    <svg width={1920} height={1080} style={{position: 'absolute', inset: 0, opacity: op * 0.7}}>
      {new Array(90).fill(0).map((_, i) => {
        const x0 = random(`rx${i}`) * 2100 - 90;
        const speed = 900 + random(`rs${i}`) * 500;
        const y0 = ((random(`ry${i}`) * 1200 + t * speed) % 1200) - 100;
        return <line key={i} x1={x0} y1={y0} x2={x0 - 8} y2={y0 + 26} stroke={LIGHT_BLUE} strokeWidth={2} strokeLinecap="round" opacity={0.35 + random(`ro${i}`) * 0.4} />;
      })}
    </svg>
  );
};

// ---------------- ring on the floor ----------------

export const FloorRing: React.FC<{x: number; y: number; rx: number; ry: number; inF: number; outF: number}> = ({x, y, rx, ry, inF, outF}) => {
  const frame = useCurrentFrame();
  const p = usePop(inF, outF, 120);
  if (!p.on) return null;
  const pulse = 0.75 + 0.25 * Math.sin((frame / 30) * Math.PI * 1.2);
  return (
    <svg width={1920} height={1080} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: p.op}}>
      <ellipse cx={x} cy={y} rx={rx * p.s} ry={ry * p.s} fill="rgba(79,163,255,0.08)" stroke={LIGHT_BLUE} strokeWidth={4}
        style={{filter: `drop-shadow(0 0 10px ${BLUE}) drop-shadow(0 0 24px ${BLUE})`}} opacity={pulse} />
    </svg>
  );
};

// ---------------- hearts: cracked / healing / breaking ----------------

export const CrackedHeart: React.FC<{size: number; crack: number; glow: number}> = ({size, crack, glow}) => (
  <div style={{position: 'relative', width: size, height: size, filter: `drop-shadow(0 0 ${8 + 20 * glow}px rgba(79,163,255,${0.5 + 0.5 * glow}))`}}>
    <Heart size={size} fill={BLUE} />
    <svg width={size} height={size} viewBox="0 0 100 100" style={{position: 'absolute', inset: 0, opacity: crack}}>
      <path d="M 50 22 L 44 38 L 56 50 L 45 64 L 52 80" fill="none" stroke="#0B1A3A" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  </div>
);

/** A heart that splits in two halves (split 0..1). */
export const BreakingHeart: React.FC<{size: number; split: number}> = ({size, split}) => {
  const half = (side: 'l' | 'r') => (
    <div style={{position: 'absolute', inset: 0, clipPath: side === 'l' ? 'polygon(0 0, 52% 0, 44% 38%, 56% 50%, 45% 64%, 52% 100%, 0 100%)' : 'polygon(52% 0, 100% 0, 100% 100%, 52% 100%, 45% 64%, 56% 50%, 44% 38%)',
      transform: `translate(${(side === 'l' ? -1 : 1) * 26 * split}px, ${40 * split * split}px) rotate(${(side === 'l' ? -1 : 1) * 18 * split}deg)`}}>
      <Heart size={size} fill={BLUE} />
    </div>
  );
  return (
    <div style={{position: 'relative', width: size, height: size, filter: `drop-shadow(0 0 16px rgba(79,163,255,${0.9 - 0.6 * split}))`, opacity: 1 - 0.7 * Math.max(0, split - 0.6) / 0.4}}>
      {half('l')}
      {half('r')}
    </div>
  );
};

// ---------------- chest that closes ----------------

export const Chest: React.FC<{close: number}> = ({close}) => (
  <svg width={190} height={170} viewBox="0 0 190 170" style={{overflow: 'visible', filter: 'drop-shadow(0 10px 20px rgba(0,0,0,0.5))'}}>
    <rect x={15} y={80} width={160} height={80} rx={10} fill="#3A2C5A" stroke={C.cardBorder} strokeWidth={4} />
    <rect x={15} y={100} width={160} height={10} fill="#4C3B74" />
    {close < 0.9 && <ellipse cx={95} cy={82} rx={70} ry={10} fill={BLUE} opacity={0.6 * (1 - close)} style={{filter: `drop-shadow(0 0 14px ${BLUE})`}} />}
    <g transform={`rotate(${-110 * (1 - close)} 15 82)`}>
      <path d="M 15 82 L 15 60 Q 95 20 175 60 L 175 82 Z" fill="#4C3B74" stroke={C.cardBorder} strokeWidth={4} />
    </g>
    <rect x={84} y={84} width={22} height={26} rx={4} fill={C.gold} />
  </svg>
);

// ---------------- linked numbered pills ----------------

export const NumberedPill: React.FC<{n: number; text: string; x: number; y: number; inF: number; outF: number}> = ({n, text, x, y, inF, outF}) => {
  const p = usePop(inF, outF, 220);
  if (!p.on) return null;
  return (
    <At x={x} y={y} style={{opacity: p.op, transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * p.s})`}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14, padding: '10px 26px 10px 10px', borderRadius: 999, border: `3px solid ${C.teal}`,
        background: 'rgba(8,9,26,0.8)', fontFamily: FONT, fontWeight: 800, fontSize: 32, letterSpacing: 2, color: C.white}}>
        <div style={{width: 44, height: 44, borderRadius: 22, background: C.teal, color: '#08091A', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{n}</div>
        {text}
      </div>
    </At>
  );
};

export {Pill};
