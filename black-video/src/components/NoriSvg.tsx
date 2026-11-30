/**
 * Vector stand-in for Nori, used when public/nori/<pose>.png is missing.
 * Round teal-mint head, big glossy eyes, pink cheeks, two-leaf sprout,
 * coral scarf, navy shoes. viewBox 300x400, feet touch the bottom edge.
 */
import React from 'react';
import type {Pose} from '../script';

type Props = {
  pose: Pose;
  /** 0..1 walk cycle phase (legs + arms swing) */
  walkPhase?: number;
  /** solid single-colour figure with no face (used for "ghosts") */
  silhouette?: string;
  /** blink 0 (open) .. 1 (closed) */
  blink?: number;
  uid: string;
};

const TEAL_LIGHT = '#B4FFF1';
const TEAL = '#5FE0C9';
const TEAL_DARK = '#1F9C88';
const NAVY = '#1B2147';
const SCARF = '#FF7A59';
const SCARF_DARK = '#E2573A';
const LEAF = '#62D46E';
const LEAF_DARK = '#2E9A45';
const CHEEK = '#FF8FA8';

export const NoriSvg: React.FC<Props> = ({pose, walkPhase = 0, silhouette, blink = 0, uid}) => {
  const sil = silhouette;
  const id = (n: string) => `${uid}-${n}`;
  const skin = sil ?? `url(#${id('skin')})`;
  const body = sil ?? `url(#${id('body')})`;
  const shoe = sil ?? NAVY;
  const scarf = sil ?? SCARF;
  const leaf = sil ?? `url(#${id('leaf')})`;
  const limb = sil ?? TEAL;

  const swing = Math.sin(walkPhase * Math.PI * 2);
  const walking = pose === 'walk';
  const sad = pose === 'sad';

  // legs
  const legL = walking ? swing * 14 : 0;
  const legR = walking ? -swing * 14 : 0;

  // look direction (pupil offset)
  const look = pose === 'point' || walking ? 9 : pose === 'think' ? -6 : 0;
  const lookY = pose === 'think' ? -8 : sad ? 5 : 0;

  // sprout droops when sad
  const sproutTilt = sad ? 28 : pose === 'happy' ? -6 : 0;

  const eye = (cx: number) => {
    if (sil) return null;
    if (pose === 'happy') {
      return (
        <path d={`M ${cx - 22} ${192} Q ${cx} ${166} ${cx + 22} ${192}`} stroke={NAVY} strokeWidth={9} fill="none" strokeLinecap="round" />
      );
    }
    const ry = 33 * (1 - blink * 0.92);
    return (
      <g>
        <ellipse cx={cx + look * 0.4} cy={188 + lookY * 0.4} rx={27} ry={ry} fill={NAVY} />
        {blink < 0.6 && (
          <>
            <ellipse cx={cx + look * 0.4 + 1} cy={188 + lookY * 0.4 + 8} rx={18} ry={ry * 0.5} fill="#2E3A7A" opacity={0.8} />
            <circle cx={cx + look + 8} cy={176 + lookY} r={10} fill="#FFFFFF" />
            <circle cx={cx + look - 7} cy={200 + lookY} r={4.5} fill="#FFFFFF" opacity={0.9} />
          </>
        )}
        {sad && (
          <path
            d={cx < 150 ? `M ${cx - 24} ${148} L ${cx + 18} ${140}` : `M ${cx - 18} ${140} L ${cx + 24} ${148}`}
            stroke={NAVY} strokeWidth={6} strokeLinecap="round"
          />
        )}
      </g>
    );
  };

  const mouth = () => {
    if (sil) return null;
    if (pose === 'happy') {
      return (
        <g>
          <path d="M 128 222 Q 150 262 172 222 Z" fill="#7A2340" />
          <path d="M 138 240 Q 150 252 162 240 Q 150 234 138 240 Z" fill="#FF7E96" />
        </g>
      );
    }
    if (sad) return <path d="M 136 238 Q 150 226 164 238" stroke={NAVY} strokeWidth={6} fill="none" strokeLinecap="round" />;
    if (pose === 'think') return <path d="M 140 234 Q 152 230 162 236" stroke={NAVY} strokeWidth={6} fill="none" strokeLinecap="round" />;
    return <path d="M 136 228 Q 150 242 164 228" stroke={NAVY} strokeWidth={6} fill="none" strokeLinecap="round" />;
  };

  // arms: [shoulderX, shoulderY, handX, handY]
  type Arm = [number, number, number, number];
  let armL: Arm = [92, 296, 74, 340];
  let armR: Arm = [208, 296, 226, 340];
  if (pose === 'point') armR = [208, 292, 292, 268];
  if (pose === 'happy') {
    armL = [94, 290, 52, 230];
    armR = [206, 290, 248, 230];
  }
  if (pose === 'think') armR = [206, 296, 176, 250];
  if (sad) {
    armL = [94, 300, 84, 346];
    armR = [206, 300, 216, 346];
  }
  if (walking) {
    armL = [92, 296, 74 - swing * 14, 338];
    armR = [208, 296, 226 + swing * 14, 338];
  }
  const arm = ([sx, sy, hx, hy]: Arm, key: string) => (
    <g key={key}>
      <line x1={sx} y1={sy} x2={hx} y2={hy} stroke={limb} strokeWidth={24} strokeLinecap="round" />
      <circle cx={hx} cy={hy} r={15} fill={sil ?? TEAL_LIGHT} />
    </g>
  );

  return (
    <svg viewBox="0 0 300 400" width="100%" height="100%" style={{overflow: 'visible'}}>
      {!sil && (
        <defs>
          <radialGradient id={id('skin')} cx="35%" cy="28%" r="80%">
            <stop offset="0%" stopColor={TEAL_LIGHT} />
            <stop offset="45%" stopColor={TEAL} />
            <stop offset="100%" stopColor={TEAL_DARK} />
          </radialGradient>
          <radialGradient id={id('body')} cx="40%" cy="20%" r="90%">
            <stop offset="0%" stopColor={TEAL_LIGHT} />
            <stop offset="50%" stopColor={TEAL} />
            <stop offset="100%" stopColor={TEAL_DARK} />
          </radialGradient>
          <linearGradient id={id('leaf')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9BF07F" />
            <stop offset="100%" stopColor={LEAF_DARK} />
          </linearGradient>
        </defs>
      )}

      {/* legs + shoes */}
      <g>
        <rect x={112 + legL} y={330} width={28} height={50} rx={14} fill={limb} />
        <rect x={160 + legR} y={330} width={28} height={50} rx={14} fill={limb} />
        <ellipse cx={124 + legL} cy={386} rx={26} ry={14} fill={shoe} />
        <ellipse cx={176 + legR} cy={386} rx={26} ry={14} fill={shoe} />
        {!sil && <ellipse cx={118 + legL} cy={381} rx={10} ry={4} fill="#3A4790" />}
        {!sil && <ellipse cx={170 + legR} cy={381} rx={10} ry={4} fill="#3A4790" />}
      </g>

      {/* body */}
      <ellipse cx={150} cy={312} rx={66} ry={50} fill={body} />

      {/* arms behind the head when raised */}
      {arm(armL, 'l')}
      {pose !== 'think' && arm(armR, 'r')}

      {/* sprout */}
      <g transform={`rotate(${sproutTilt} 150 70)`}>
        <path d="M 150 72 Q 148 50 152 34" stroke={sil ?? LEAF_DARK} strokeWidth={7} fill="none" strokeLinecap="round" />
        <path d="M 152 36 Q 128 4 104 22 Q 124 44 152 36 Z" fill={leaf} />
        <path d="M 152 36 Q 178 2 204 18 Q 182 44 152 36 Z" fill={leaf} />
      </g>

      {/* head */}
      <ellipse cx={150} cy={180} rx={120} ry={112} fill={skin} />
      {!sil && <ellipse cx={112} cy={118} rx={38} ry={20} fill="#FFFFFF" opacity={0.35} transform="rotate(-25 112 118)" />}

      {/* face */}
      {!sil && (
        <>
          <ellipse cx={86} cy={226} rx={20} ry={12} fill={CHEEK} opacity={sad ? 0.45 : 0.75} />
          <ellipse cx={214} cy={226} rx={20} ry={12} fill={CHEEK} opacity={sad ? 0.45 : 0.75} />
          {eye(108)}
          {eye(192)}
          {mouth()}
        </>
      )}

      {/* scarf */}
      <path d="M 82 268 Q 150 300 218 268 L 220 290 Q 150 322 80 290 Z" fill={scarf} />
      <path d="M 186 292 L 210 344 L 186 350 L 172 300 Z" fill={sil ?? SCARF_DARK} />

      {/* thinking hand in front of the face */}
      {pose === 'think' && arm(armR, 'r2')}
    </svg>
  );
};
