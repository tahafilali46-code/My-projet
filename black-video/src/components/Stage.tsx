import React, {useMemo} from 'react';
import {AbsoluteFill, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {HEIGHT, LAYOUT, WIDTH} from '../script';
import {C} from '../theme';
import {Timeline, lightAt, particleTime, spotX} from '../timeline';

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

export const Stage: React.FC<{tl: Timeline}> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const light = lightAt(tl, frame);
  const sx = spotX(tl, frame);
  const topX = (sx + WIDTH / 2) / 2; // cone starts near top centre and leans toward the character
  const t = particleTime(tl, frame); // slows down during the reveal
  void fps;
  const floor = LAYOUT.floorLineY;

  const comets = useMemo(
    () =>
      new Array(COMETS).fill(0).map((_, i) => ({
        x: random(`cx${i}`) * (WIDTH + 400),
        y: random(`cy${i}`) * (HEIGHT + 200),
        tail: 30 + random(`ct${i}`) * 30,
        head: 3 + random(`ch${i}`),
        speed: 25 + random(`cs${i}`) * 35,
        op: 0.45 + random(`co${i}`) * 0.4,
        color: pickColor(random(`cc${i}`)),
      })),
    [],
  );
  const dots = useMemo(
    () =>
      new Array(DOTS).fill(0).map((_, i) => ({
        x: random(`dx${i}`) * WIDTH,
        y: random(`dy${i}`) * (HEIGHT + 100),
        size: 2 + random(`ds${i}`) * 3,
        rise: 8 + random(`dr${i}`) * 18,
        sway: 6 + random(`dw${i}`) * 14,
        tw: 0.4 + random(`dt${i}`) * 0.9, // twinkles per second
        phase: random(`dp${i}`) * Math.PI * 2,
        color: pickColor(random(`dc${i}`)),
      })),
    [],
  );
  const bokeh = useMemo(
    () =>
      new Array(BOKEH).fill(0).map((_, i) => ({
        x: random(`bx${i}`) * WIDTH,
        y: 80 + random(`by${i}`) * 700,
        size: 40 + random(`bs${i}`) * 50,
        op: 0.05 + random(`bo${i}`) * 0.07,
        vx: (random(`bv${i}`) - 0.5) * 14,
        vy: (random(`bw${i}`) - 0.5) * 8,
      })),
    [],
  );

  // two orbit rings on the floor around the character
  const orbits = [
    {rx: 330, ry: 52, speed: 0.12, tiltAmp: 3, dash: '8 12', dir: 1},
    {rx: 470, ry: 78, speed: -0.08, tiltAmp: 4, dash: '4 14', dir: -1},
  ];
  const orbitCy = floor - 4;

  return (
    <AbsoluteFill style={{backgroundColor: C.bg, overflow: 'hidden'}}>
      {/* bokeh (deep background) */}
      {bokeh.map((b, i) => (
        <div
          key={`b${i}`}
          style={{
            position: 'absolute',
            left: wrap(b.x + b.vx * t, -120, WIDTH + 240) - b.size / 2,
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

      {/* light cone */}
      <svg width={WIDTH} height={HEIGHT} style={{position: 'absolute', inset: 0, filter: 'blur(70px)', opacity: light}}>
        <defs>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.spot} stopOpacity={0.75} />
            <stop offset="100%" stopColor={C.spot} stopOpacity={0.35} />
          </linearGradient>
        </defs>
        <polygon points={`${topX - 70},-80 ${topX + 70},-80 ${sx + 330},${floor} ${sx - 330},${floor}`} fill="url(#cone)" />
      </svg>

      {/* pool of light on the floor */}
      <div
        style={{
          position: 'absolute',
          left: sx - 340,
          top: floor - 60,
          width: 680,
          height: 120,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse at center, rgba(110,122,210,0.75) 0%, rgba(70,80,160,0.35) 45%, rgba(70,80,160,0) 72%)',
          filter: 'blur(14px)',
          opacity: light,
        }}
      />

      {/* floor line */}
      <div style={{position: 'absolute', left: 0, top: floor - 1, width: WIDTH, height: 2, background: C.floor}} />

      {/* orbit rings around the stage floor (behind the character) */}
      <svg width={WIDTH} height={HEIGHT} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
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

      {/* floating dots, drifting up and twinkling */}
      {dots.map((d, i) => {
        const tw = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t * d.tw * Math.PI * 2 + d.phase));
        const y = wrap(d.y - d.rise * t, -20, HEIGHT + 60);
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
        const x = wrap(c.x + dist * Math.cos(COMET_ANGLE), -200, WIDTH + 400);
        const y = wrap(c.y + dist * Math.sin(COMET_ANGLE), -100, HEIGHT + 200);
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
