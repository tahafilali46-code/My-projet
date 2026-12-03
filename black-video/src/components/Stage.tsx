import React, {useMemo} from 'react';
import {AbsoluteFill, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {HEIGHT, LAYOUT, NORI_GLOW, WIDTH} from '../script';
import {C} from '../theme';

// Particle colours, matched to Nori: mostly teal + mint, a few scarf-coral and sprout-green.
const TEAL = '#3DD6C4';
const MINT = '#7FF0E2';
const CORAL = '#FF7A59';
const GREEN = '#7BD389';
const pickColor = (r: number) => (r < 0.45 ? TEAL : r < 0.8 ? MINT : r < 0.9 ? CORAL : GREEN);

const COMETS = 25;
const DOTS = 40;
const BOKEH = 8;
const COMET_ANGLE = (-14 * Math.PI) / 180; // left -> right, slightly upward

const wrap = (v: number, min: number, span: number) => ((((v - min) % span) + span) % span) + min;

const mix = (a: string, b: string, k: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
};

/**
 * Background stage: dark sky, particles in Nori's colours, faint glow + shadow + floor orbits.
 * light = scene light (dims particles), t = particle clock in seconds, sx = Nori's x,
 * deep = 0..1 shift to deep navy with a soft blue glow, particlesOnly = no floor/glow (for fills).
 */
export const Stage: React.FC<{
  light: number;
  t: number;
  sx: number;
  deep?: number;
  w?: number;
  h?: number;
  particlesOnly?: boolean;
}> = ({light, t, sx, deep = 0, w = WIDTH, h = HEIGHT, particlesOnly = false}) => {
  useCurrentFrame();
  useVideoConfig();
  const WIDTH_ = w;
  const HEIGHT_ = h;
  const floor = LAYOUT.floorLineY;

  const comets = useMemo(
    () =>
      new Array(COMETS).fill(0).map((_, i) => ({
        x: random(`cx${i}`) * (WIDTH_ + 400),
        y: random(`cy${i}`) * (HEIGHT_ + 200),
        tail: 30 + random(`ct${i}`) * 30,
        head: 3 + random(`ch${i}`),
        speed: 25 + random(`cs${i}`) * 35,
        op: 0.45 + random(`co${i}`) * 0.4,
        color: pickColor(random(`cc${i}`)),
      })),
    [w, h],
  );
  const dots = useMemo(
    () =>
      new Array(DOTS).fill(0).map((_, i) => ({
        x: random(`dx${i}`) * WIDTH_,
        y: random(`dy${i}`) * (HEIGHT_ + 100),
        size: 2 + random(`ds${i}`) * 3,
        rise: 8 + random(`dr${i}`) * 18,
        sway: 6 + random(`dw${i}`) * 14,
        tw: 0.4 + random(`dt${i}`) * 0.9, // twinkles per second
        phase: random(`dp${i}`) * Math.PI * 2,
        color: pickColor(random(`dc${i}`)),
      })),
    [w, h],
  );
  const bokeh = useMemo(
    () =>
      new Array(BOKEH).fill(0).map((_, i) => ({
        x: random(`bx${i}`) * WIDTH_,
        y: 80 + random(`by${i}`) * 700,
        size: 40 + random(`bs${i}`) * 50,
        op: 0.05 + random(`bo${i}`) * 0.07,
        vx: (random(`bv${i}`) - 0.5) * 14,
        vy: (random(`bw${i}`) - 0.5) * 8,
      })),
    [w, h],
  );

  // two orbit rings on the floor around the character
  const orbits = [
    {rx: 330, ry: 52, speed: 0.12, tiltAmp: 3, dash: '8 12', dir: 1},
    {rx: 470, ry: 78, speed: -0.08, tiltAmp: 4, dash: '4 14', dir: -1},
  ];
  const orbitCy = floor - 4;

  return (
    <AbsoluteFill style={{backgroundColor: deep > 0 ? mix(C.bg, '#0B1A3A', deep) : C.bg, overflow: 'hidden'}}>
      {deep > 0 && (
        <div style={{position: 'absolute', left: WIDTH_ / 2 - 900, top: HEIGHT_ / 2 - 900, width: 1800, height: 1800, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(79,163,255,0.22) 0%, rgba(79,163,255,0.06) 40%, rgba(79,163,255,0) 70%)', opacity: deep}} />
      )}
      {/* bokeh (deep background) */}
      {bokeh.map((b, i) => (
        <div
          key={`b${i}`}
          style={{
            position: 'absolute',
            left: wrap(b.x + b.vx * t, -120, WIDTH_ + 240) - b.size / 2,
            top: b.y + b.vy * t + 20 * Math.sin(t * 0.3 + i) - b.size / 2,
            width: b.size,
            height: b.size,
            borderRadius: '50%',
            background: TEAL,
            filter: `blur(${b.size * 0.22}px)`,
            opacity: b.op * light,
          }}
        />
      ))}

      {!particlesOnly && (<>
      {/* very faint, wide teal glow behind Nori (no spotlight) */}
      <div
        style={{
          position: 'absolute',
          left: sx - NORI_GLOW.backGlowRadius,
          top: floor - LAYOUT.characterHeight / 2 - NORI_GLOW.backGlowRadius,
          width: NORI_GLOW.backGlowRadius * 2,
          height: NORI_GLOW.backGlowRadius * 2,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${TEAL} 0%, rgba(61,214,196,0) 70%)`,
          opacity: NORI_GLOW.backGlow,
        }}
      />

      {/* soft small shadow under his feet */}
      <div
        style={{
          position: 'absolute',
          left: sx - 150,
          top: floor - 22,
          width: 300,
          height: 40,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.3) 50%, rgba(0,0,0,0) 75%)',
          filter: 'blur(6px)',
        }}
      />

      {/* floor line */}
      <div style={{position: 'absolute', left: 0, top: floor - 1, width: WIDTH_, height: 2, background: C.floor}} />

      {/* orbit rings around the stage floor (behind the character) */}
      <svg width={WIDTH_} height={HEIGHT_} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        {orbits.map((o, i) => {
          const a = t * o.speed * Math.PI * 2 + i * 2.1;
          const tilt = o.tiltAmp * Math.sin(t * 0.25 + i);
          const dx = o.rx * Math.cos(a);
          const dy = o.ry * Math.sin(a);
          return (
            <g key={`o${i}`} transform={`rotate(${tilt} ${sx} ${orbitCy})`} opacity={light}>
              <ellipse cx={sx} cy={orbitCy} rx={o.rx} ry={o.ry} fill="none" stroke={TEAL} strokeOpacity={0.25} strokeWidth={2}
                strokeDasharray={o.dash} strokeDashoffset={o.dir * t * 25} />
              <circle cx={sx + dx} cy={orbitCy + dy} r={4.5} fill={MINT} style={{filter: `drop-shadow(0 0 6px ${TEAL}) drop-shadow(0 0 12px ${TEAL})`}} />
            </g>
          );
        })}
      </svg>

      </>)}

      {/* floating dots, drifting up and twinkling */}
      {dots.map((d, i) => {
        const tw = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t * d.tw * Math.PI * 2 + d.phase));
        const y = wrap(d.y - d.rise * t, -20, HEIGHT_ + 60);
        const x = d.x + d.sway * Math.sin(t * 0.5 + d.phase);
        return (
          <div
            key={`d${i}`}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: d.size,
              height: d.size,
              borderRadius: '50%',
              background: d.color,
              boxShadow: `0 0 ${d.size * 2}px ${d.color}, 0 0 ${d.size * 4}px ${d.color}`,
              opacity: tw * light,
            }}
          />
        );
      })}

      {/* comets: glowing head + fading tail */}
      {comets.map((c, i) => {
        const dist = c.speed * t;
        const x = wrap(c.x + dist * Math.cos(COMET_ANGLE), -200, WIDTH_ + 400);
        const y = wrap(c.y + dist * Math.sin(COMET_ANGLE), -100, HEIGHT_ + 200);
        return (
          <div
            key={`c${i}`}
            style={{
              position: 'absolute',
              left: x - c.tail,
              top: y - c.head / 2,
              width: c.tail + c.head,
              height: c.head,
              transform: `rotate(${(COMET_ANGLE * 180) / Math.PI}deg)`,
              transformOrigin: `${c.tail + c.head / 2}px 50%`,
              opacity: c.op * light,
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: c.head / 2 - 1,
                width: c.tail,
                height: 2,
                borderRadius: 1,
                background: `linear-gradient(90deg, rgba(0,0,0,0), ${c.color})`,
                opacity: 0.8,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: c.tail,
                top: 0,
                width: c.head,
                height: c.head,
                borderRadius: '50%',
                background: '#FFFFFF',
                boxShadow: `0 0 4px ${c.color}, 0 0 10px ${c.color}, 0 0 18px ${c.color}`,
              }}
            />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
