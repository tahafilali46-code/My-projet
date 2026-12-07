import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {CamSpec, WendigoScene} from './Stage';

const CAMS: [string, CamSpec][] = [
  ['front', {pos: [0, 1.8, 5.5], target: [0, 1.6, 0], fov: 40}],
  ['side', {pos: [5.5, 1.8, 0], target: [0, 1.6, 0], fov: 40}],
  ['head front', {pos: [0, 2.5, 2.2], target: [0, 2.35, 0.5], fov: 35}],
  ['head side', {pos: [2.0, 2.5, 0.6], target: [0, 2.35, 0.5], fov: 35}],
  ['torso 3/4', {pos: [1.4, 2.0, 2.4], target: [0, 1.9, 0.3], fov: 40}],
];
export const Test3D: React.FC = () => {
  const f = useCurrentFrame();
  const [n, cam] = CAMS[Math.floor(f / 30) % CAMS.length];
  return (
    <AbsoluteFill style={{background: 'radial-gradient(#3a2a2a, #000)'}}>
      <WendigoScene cam={cam} actor={{action: 'idle', t: 1}} light="reveal" />
      <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', color: '#fff', fontSize: 60, fontFamily: 'sans-serif'}}>{n}</div>
    </AbsoluteFill>
  );
};
