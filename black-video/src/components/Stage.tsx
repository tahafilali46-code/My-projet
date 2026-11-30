import React, {useMemo} from 'react';
import {AbsoluteFill, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {HEIGHT, LAYOUT, WIDTH} from '../script';
import {C} from '../theme';
import {Timeline, lightAt, spotX} from '../timeline';

const PARTICLES = 70;
const ANGLE = (-12 * Math.PI) / 180; // left -> right, slightly upward

export const Stage: React.FC<{tl: Timeline}> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const light = lightAt(tl, frame);
  const sx = spotX(tl, frame);
  const topX = (sx + WIDTH / 2) / 2; // cone starts near top centre and leans toward the character

  const particles = useMemo(
    () =>
      new Array(PARTICLES).fill(0).map((_, i) => ({
        x: random(`px${i}`) * (WIDTH + 400) - 200,
        y: random(`py${i}`) * (HEIGHT + 200) - 100,
        len: 10 + random(`pl${i}`) * 30,
        speed: 18 + random(`ps${i}`) * 40,
        op: 0.2 + random(`po${i}`) * 0.3,
      })),
    [],
  );

  const t = frame / fps;
  const spanX = WIDTH + 400;
  const spanY = HEIGHT + 200;
  const floor = LAYOUT.floorLineY;

  return (
    <AbsoluteFill style={{backgroundColor: C.bg, overflow: 'hidden'}}>
      {/* light cone */}
      <svg width={WIDTH} height={HEIGHT} style={{position: 'absolute', inset: 0, filter: 'blur(70px)', opacity: light}}>
        <defs>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.spot} stopOpacity={0.75} />
            <stop offset="100%" stopColor={C.spot} stopOpacity={0.35} />
          </linearGradient>
        </defs>
        <polygon
          points={`${topX - 70},-80 ${topX + 70},-80 ${sx + 330},${floor} ${sx - 330},${floor}`}
          fill="url(#cone)"
        />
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

      {/* drifting light streaks */}
      {particles.map((p, i) => {
        const d = p.speed * t;
        const x = ((((p.x + d * Math.cos(ANGLE)) % spanX) + spanX) % spanX) - 200;
        const y = ((((p.y + d * Math.sin(ANGLE)) % spanY) + spanY) % spanY) - 100;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: p.len,
              height: 2,
              borderRadius: 1,
              background: 'linear-gradient(90deg, rgba(200,208,255,0), rgba(200,208,255,1))',
              opacity: p.op * light,
              transform: `rotate(${(ANGLE * 180) / Math.PI}deg)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
