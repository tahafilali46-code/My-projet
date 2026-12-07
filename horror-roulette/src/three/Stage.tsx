/**
 * 3D stage for the Wendigo: transparent canvas (composited over the 2D environments),
 * cinematic lights, fog, and a frame-driven camera.
 */
import React, {useLayoutEffect} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Wendigo, WendigoAction, wendigoPose} from './Wendigo';

export type V3 = [number, number, number];
export type CamSpec = {pos: V3; target: V3; fov?: number; roll?: number};
export type Actor = {
  action: WendigoAction;
  t: number; // action-local time (s)
  p?: number; // progress 0..1 for one-shot actions
  pos?: V3;
  rotY?: number;
  scale?: number;
  eyeGlow?: number;
  emissive?: number;
  opacity?: number;
  spin?: number; // extra Y spin (sealing)
  lean?: number;
};
export type LightPreset = 'red' | 'cold' | 'interior' | 'genjutsu' | 'reveal' | 'strike';

const CameraRig: React.FC<{cam: CamSpec}> = ({cam}) => {
  const {camera} = useThree();
  useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.position.set(...cam.pos);
    c.fov = cam.fov ?? 35;
    c.near = 0.05;
    c.far = 100;
    c.aspect = 1080 / 1920;
    c.lookAt(new THREE.Vector3(...cam.target));
    if (cam.roll) c.rotateZ(cam.roll);
    c.updateProjectionMatrix();
  }, [camera, cam]);
  return null;
};

const Lights: React.FC<{preset: LightPreset; flash?: number}> = ({preset, flash = 0}) => {
  const rim = preset === 'cold' ? '#7fa6ff' : preset === 'genjutsu' ? '#ff1a00' : '#ff2414';
  const key = preset === 'red' || preset === 'genjutsu' ? '#a05050' : preset === 'strike' ? '#ffb08a' : '#8fa4d8';
  return (
    <>
      <ambientLight intensity={preset === 'reveal' ? 0.12 : 0.2} color="#40404c" />
      {/* key */}
      <directionalLight position={[2.5, 4, 5]} intensity={preset === 'reveal' ? 1.6 : 2.2} color={key} />
      <spotLight position={[0, 3.2, 3]} angle={0.35} penumbra={0.8} intensity={preset === 'reveal' ? 25 : 18} distance={9} color="#d8c8c0" target-position={[0, 2.3, 0.4]} />
      {/* strong rims from behind */}
      <pointLight position={[-2.2, 3.2, -2.2]} intensity={preset === 'cold' ? 30 : 70} distance={12} color={rim} />
      <pointLight position={[2.2, 2.6, -2.0]} intensity={preset === 'cold' ? 25 : 60} distance={12} color={rim} />
      {/* under-light for menace */}
      <pointLight position={[0, 0.2, 1.8]} intensity={preset === 'reveal' ? 6 : 3} distance={6} color={preset === 'cold' ? '#405080' : '#701010'} />
      {flash > 0 && <pointLight position={[0, 3, 3]} intensity={flash * 120} distance={15} color="#fff2e0" />}
    </>
  );
};

export const WendigoScene: React.FC<{cam: CamSpec; actor: Actor; light?: LightPreset; fog?: [string, number, number]; flash?: number; style?: React.CSSProperties}> = ({
  cam,
  actor,
  light = 'red',
  fog = ['#050304', 6, 22],
  flash = 0,
  style,
}) => {
  const pose = wendigoPose(actor.action, actor.t, actor.p ?? 0);
  return (
    <ThreeCanvas width={1080} height={1920} gl={{alpha: true, antialias: true, premultipliedAlpha: false}} style={{position: 'absolute', inset: 0, ...style}}>
      <CameraRig cam={cam} />
      <fog attach="fog" args={fog} />
      <Lights preset={light} flash={flash} />
      <group position={actor.pos ?? [0, 0, 0]} rotation={[actor.lean ?? 0, (actor.rotY ?? 0) + (actor.spin ?? 0), 0]} scale={actor.scale ?? 1}>
        <Wendigo pose={pose} eyeGlow={actor.eyeGlow ?? 0.7} emissive={actor.emissive ?? 0} opacity={actor.opacity ?? 1} />
      </group>
    </ThreeCanvas>
  );
};
