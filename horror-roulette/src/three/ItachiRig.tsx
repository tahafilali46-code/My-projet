/**
 * Itachi 2.5D puppet rig: the anime artwork is mapped onto a dense mesh that is deformed every frame
 * (Live2D-style warp deformers). Because the mesh deforms continuously there are no holes, and the
 * character keeps its original anime look while breathing, blinking, turning his head, extending his
 * arm, with cloak and hair moving in the wind.
 */
import React, {useLayoutEffect, useMemo, useState} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {continueRender, delayRender, staticFile} from 'remotion';
import * as THREE from 'three';
import {Character} from '../types';

const IW = 936;
const IH = 1152;
// rig landmarks in image pixels
const NECK = {x: 515, y: 235};
const HEAD = {x: 505, y: 115};
const SHOULDER = {x: 330, y: 265};
const HAND = {x: 420, y: 380};
const EYES = [
  {x: 470, y: 93},
  {x: 540, y: 108},
];

export type ItachiPose = {
  t: number;
  breath?: number; // amplitude multiplier (default 1)
  headTilt?: number; // radians, in-plane rotation around the neck
  headX?: number; // px shift (image space) — fakes a slight head turn
  arm?: number; // radians, rotation of the reaching arm around the shoulder (+ = raise toward camera)
  reach?: number; // 0..1 extra extension of the arm
  wind?: number; // cloak / hair wind strength (default 1)
  blink?: number; // 0 open .. 1 closed (override); otherwise automatic blinks at blinkAt
  blinkAt?: number[];
  glow?: number; // Sharingan glow 0..1
};

const g2 = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
const sstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const rot = (x: number, y: number, px: number, py: number, a: number, w: number) => {
  const c = Math.cos(a * w), s = Math.sin(a * w);
  const dx = x - px, dy = y - py;
  return [px + dx * c - dy * s, py + dx * s + dy * c];
};

/** Deform an image-space point for the pose. */
export const deform = (x0: number, y0: number, p: ItachiPose): [number, number] => {
  const t = p.t;
  const wind = p.wind ?? 1;
  let x = x0, y = y0;
  // breathing: chest expands, shoulders rise slightly
  const b = Math.sin(t * 1.9) * (p.breath ?? 1);
  const wc = g2(x0, y0, 500, 430, 260, 240);
  x += (x0 - 500) * 0.012 * b * wc;
  y += -6 * b * g2(x0, y0, 500, 260, 320, 160);
  // reaching arm (rotate around shoulder, weight by arm region, extend along arm direction)
  const wa = g2(x0, y0, 410, 360, 170, 140) * (1 - sstep(560, 640, x0)) * sstep(220, 290, y0);
  if (p.arm || p.reach) {
    [x, y] = rot(x, y, SHOULDER.x, SHOULDER.y, -(p.arm ?? 0), wa);
    const ext = (p.reach ?? 0) * 40 * wa;
    const dx = HAND.x - SHOULDER.x, dy = HAND.y - SHOULDER.y;
    const L = Math.hypot(dx, dy);
    x += (dx / L) * ext;
    y += (dy / L) * ext;
  }
  // head: in-plane tilt around the neck + small lateral shift (turn)
  const wh = sstep(270, 200, y0) * g2(x0, y0, HEAD.x, HEAD.y, 260, 400);
  const idleTilt = Math.sin(t * 0.7) * 0.012;
  [x, y] = rot(x, y, NECK.x, NECK.y, (p.headTilt ?? 0) + idleTilt, wh);
  x += (p.headX ?? 0) * wh * (1 - 0.4 * sstep(60, 160, y0));
  // hair strands sway (sides of the head)
  const whair = g2(x0, y0, 420, 170, 70, 120) + g2(x0, y0, 600, 180, 60, 120);
  x += Math.sin(t * 2.3 + y0 * 0.02) * 5 * wind * whair;
  // cloak sway: grows toward the hem, strongest on the tattered left side
  const wl = sstep(560, 1100, y0) * (0.5 + 0.8 * sstep(500, 80, x0));
  x += (Math.sin(t * 1.6 + y0 * 0.008) * 14 + Math.sin(t * 3.1 + y0 * 0.02) * 5) * wind * wl;
  y += Math.sin(t * 1.3 + x0 * 0.01) * 4 * wind * wl;
  // whole-body idle drift
  x += Math.sin(t * 0.5) * 3;
  return [x, y];
};

type Placement = {width: number; left: number; top: number; zoom: number; fx: number; fy: number};
const place = (pl: Placement, x: number, y: number): [number, number] => {
  const sx = pl.left + (x / IW) * pl.width;
  const sy = pl.top + (y / IH) * pl.width * (IH / IW);
  const ox = pl.left + pl.fx * pl.width;
  const oy = pl.top + pl.fy * pl.width * (IH / IW);
  return [ox + (sx - ox) * pl.zoom, oy + (sy - oy) * pl.zoom];
};

const NX = 56;
const NY = 68;

const Mesh: React.FC<{tex: THREE.Texture; pose: ItachiPose; pl: Placement}> = ({tex, pose, pl}) => {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array((NX + 1) * (NY + 1) * 3);
    const uv = new Float32Array((NX + 1) * (NY + 1) * 2);
    const idx: number[] = [];
    for (let j = 0; j <= NY; j++)
      for (let i = 0; i <= NX; i++) {
        const k = j * (NX + 1) + i;
        uv[k * 2] = i / NX;
        uv[k * 2 + 1] = 1 - j / NY;
        if (i < NX && j < NY) {
          const a = k, b = k + 1, c = k + NX + 1, d = k + NX + 2;
          idx.push(a, c, b, b, c, d);
        }
      }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide}), [tex]);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let j = 0; j <= NY; j++)
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const [dx, dy] = deform((i / NX) * IW, (j / NY) * IH, pose);
      const [sx, sy] = place(pl, dx, dy);
      p.setXYZ(k, sx, -sy, 0);
    }
  p.needsUpdate = true;
  geo.computeBoundingSphere();
  return <mesh geometry={geo} material={mat} />;
};

const OrthoPixels: React.FC = () => {
  const {camera, set} = useThree();
  const cam = useMemo(() => {
    const c = new THREE.OrthographicCamera(0, 1080, 0, -1920, -10, 10);
    c.position.set(0, 0, 5);
    c.updateProjectionMatrix();
    return c;
  }, []);
  useLayoutEffect(() => {
    set({camera: cam});
  }, [cam, set, camera]);
  return null;
};

const useTexture = (src: string) => {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const [handle] = useState(() => delayRender('itachi texture'));
  useLayoutEffect(() => {
    new THREE.TextureLoader().load(src, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTex(t);
      continueRender(handle);
    });
  }, [src, handle]);
  return tex;
};

export const ItachiRig: React.FC<{
  c: Character;
  width: number;
  left: number;
  top: number;
  zoom?: number;
  pose: ItachiPose;
  style?: React.CSSProperties;
  eyeColor?: string;
}> = ({c, width, left, top, zoom = 1, pose, style, eyeColor = 'rgba(255,25,25,0.95)'}) => {
  const tex = useTexture(staticFile(c.image.replace(/^assets\//, '').replace('.png', '_cut.png')));
  const pl: Placement = {width, left, top, zoom, fx: c.focus.x, fy: c.focus.y};
  // blink: automatic quick blinks at given times
  let blink = pose.blink ?? 0;
  for (const bt of pose.blinkAt ?? []) {
    const d = pose.t - bt;
    if (d > 0 && d < 0.22) blink = Math.max(blink, Math.sin((d / 0.22) * Math.PI));
  }
  const k = (width / IW) * zoom; // image px -> screen px
  return (
    <div style={{position: 'absolute', inset: 0, ...style}}>
      <ThreeCanvas width={1080} height={1920} gl={{alpha: true, antialias: true}} style={{position: 'absolute', inset: 0}}>
        <OrthoPixels />
        {tex && <Mesh tex={tex} pose={pose} pl={pl} />}
      </ThreeCanvas>
      {EYES.map((e, i) => {
        const [dx, dy] = deform(e.x, e.y, pose);
        const [sx, sy] = place(pl, dx, dy);
        const ew = 27 * k;
        const eh = 11 * k;
        return (
          <React.Fragment key={i}>
            {(pose.glow ?? 0) > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: sx - ew * 0.35,
                  top: sy - eh * 0.4,
                  width: ew * 0.7,
                  height: eh * 0.8,
                  borderRadius: '50%',
                  background: eyeColor,
                  opacity: pose.glow,
                  mixBlendMode: 'screen',
                  boxShadow: `0 0 ${ew * 0.5}px ${ew * 0.2}px ${eyeColor}, 0 0 ${ew * 1.6}px ${ew * 0.5}px rgba(255,0,0,0.5)`,
                }}
              />
            )}
            {blink > 0.02 && (
              <div
                style={{
                  position: 'absolute',
                  left: sx - ew / 2,
                  top: sy - eh / 2 - 1,
                  width: ew,
                  height: eh * blink + 1,
                  borderRadius: '0 0 50% 50%',
                  background: 'linear-gradient(#6e544c, #8a6a5e)',
                  borderBottom: `${Math.max(1, 2 * k)}px solid #1a0f0f`,
                  transform: `rotate(${i === 0 ? -4 : 10}deg)`,
                }}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
