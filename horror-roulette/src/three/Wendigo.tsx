/**
 * Procedural, rigged 3D Wendigo (three.js / react-three-fiber).
 * Everything is generated in code: gnarled limb geometry, ribcage, deer skull, branching antlers.
 * The rig is a joint hierarchy; `wendigoPose(action, t)` returns joint rotations for each action.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';

/* ------------------------------------------------------------------ deterministic noise */
const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const smooth = (t: number) => t * t * (3 - 2 * t);
export const vnoise = (x: number, y: number, z: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  );
};
const fbm = (x: number, y: number, z: number) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.3, y * 2.3, z * 2.3) * 0.3 + vnoise(x * 5.1, y * 5.1, z * 5.1) * 0.1;
const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/** Displace a geometry along its normals with fbm noise and bake mottled vertex colours. */
const gnarl = (g: THREE.BufferGeometry, amount: number, freq: number, seed: number, base: THREE.Color, dirt = 0.35) => {
  g.computeVertexNormals();
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const v = fbm(x * freq + seed, y * freq, z * freq);
    const d = (v - 0.5) * amount;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
    const k = 1 - dirt + dirt * fbm(x * 6 + seed, y * 6, z * 6) * 1.6;
    cols[i * 3] = base.r * k;
    cols[i * 3 + 1] = base.g * k;
    cols[i * 3 + 2] = base.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
};

/** Procedural mottled / veined skin texture (cached). */
const texCache: Record<string, THREE.CanvasTexture> = {};
const makeTex = (kind: 'skin' | 'bone' | 'bump', seed: number) => {
  const key = kind + seed;
  if (texCache[key]) return texCache[key];
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      const a = u * Math.PI * 2, b = v * Math.PI * 2;
      const X = Math.cos(a) * 1.6, Y = Math.sin(a) * 1.6, Z = Math.cos(b) * 1.6 + seed, W = Math.sin(b) * 1.6;
      const n1 = fbm(X * 2 + W, Y * 2, Z * 2);
      const n2 = fbm(X * 7, Y * 7 + W * 3, Z * 7);
      const vein = Math.pow(1 - Math.abs(fbm(X * 3.3, Y * 3.3 + W, Z * 3.3) * 2 - 1), 14);
      let r: number, g: number, bl: number;
      if (kind === 'bump') {
        const h = n2 * 0.7 + n1 * 0.3 - vein * 0.4;
        r = g = bl = h * 255;
      } else if (kind === 'bone') {
        const k = 0.65 + 0.35 * n1 - 0.25 * Math.pow(n2, 3);
        r = 222 * k; g = 210 * k; bl = 188 * k;
      } else {
        const k = 0.55 + 0.5 * n1 * (0.7 + 0.3 * n2);
        r = 118 * k + vein * 40; g = 108 * k - vein * 10; bl = 102 * k - vein * 5;
        if (n2 > 0.62) { r *= 0.6; g *= 0.5; bl *= 0.5; }
      }
      const i = (y * N + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = bl; img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  if (kind !== 'bump') t.colorSpace = THREE.SRGBColorSpace;
  texCache[key] = t;
  return t;
};

const SKIN = new THREE.Color('#ffffff');
const BONE = new THREE.Color('#ffffff');
const DARK = new THREE.Color('#2a2220');

/* ------------------------------------------------------------------ parts */
type MatProps = {skinMat: THREE.Material; boneMat: THREE.Material};

/** A limb segment hanging along -Y from its joint; children attach at its end. */
const Seg: React.FC<{len: number; r0: number; r1: number; seed: number; mat: THREE.Material; rot?: [number, number, number]; children?: React.ReactNode; knob?: boolean}> = ({
  len,
  r0,
  r1,
  seed,
  mat,
  rot = [0, 0, 0],
  children,
  knob = true,
}) => {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(r1, r0, len, 12, 16, false);
    // sinewy profile: thinner in the middle
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / len + 0.5; // 0 bottom .. 1 top
      const pinch = 1 - 0.28 * Math.sin(Math.PI * y);
      p.setX(i, p.getX(i) * pinch);
      p.setZ(i, p.getZ(i) * pinch);
    }
    return gnarl(g, (r0 + r1) * 0.55, 7, seed, SKIN);
  }, [len, r0, r1, seed]);
  const k = useMemo(() => gnarl(new THREE.SphereGeometry(r0 * 1.02, 12, 10), r0 * 0.5, 9, seed + 3, SKIN), [r0, seed]);
  return (
    <group rotation={rot}>
      {knob && <mesh geometry={k} material={mat} />}
      <mesh geometry={geo} material={mat} position={[0, -len / 2, 0]} />
      <group position={[0, -len, 0]}>{children}</group>
    </group>
  );
};

const Claw: React.FC<{len: number; seed: number; mat: THREE.Material; rot: [number, number, number]}> = ({len, seed, mat, rot}) => {
  const geo = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      pts.push(new THREE.Vector3(0, -u * len, Math.sin(u * 1.4) * len * 0.35));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 16, 0.022, 6, false);
    // taper to a point
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = clamp01(-p.getY(i) / len);
      const c = curve.getPoint(u);
      const s = 1 - 0.9 * u;
      p.setXYZ(i, c.x + (p.getX(i) - c.x) * s, p.getY(i), c.z + (p.getZ(i) - c.z) * s);
    }
    return gnarl(g, 0.01, 20, seed, DARK, 0.2);
  }, [len, seed]);
  return <mesh geometry={geo} material={mat} rotation={rot} />;
};
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Branching antler built from tapered tubes. */
const useAntler = (side: 1 | -1, seed: number) =>
  useMemo(() => {
    const r = rng(seed);
    const geos: THREE.BufferGeometry[] = [];
    const tips: THREE.Vector3[] = [];
    const branch = (start: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
      const pts = [start.clone()];
      let cur = start.clone();
      let d = dir.clone().normalize();
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        d.add(new THREE.Vector3((r() - 0.5) * 0.35, (r() - 0.3) * 0.25, (r() - 0.5) * 0.3)).normalize();
        cur = cur.clone().add(d.clone().multiplyScalar(len / steps));
        pts.push(cur);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const g = new THREE.TubeGeometry(curve, 18, rad, 7, false);
      const p = g.attributes.position as THREE.BufferAttribute;
      // taper along length
      const total = curve.getLength();
      for (let i = 0; i < p.count; i++) {
        const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
        let best = 0, bd = 1e9;
        for (let k = 0; k <= 20; k++) {
          const dd = curve.getPoint(k / 20).distanceToSquared(v);
          if (dd < bd) { bd = dd; best = k / 20; }
        }
        const c = curve.getPoint(best);
        const s = 1 - 0.75 * best;
        p.setXYZ(i, c.x + (v.x - c.x) * s, c.y + (v.y - c.y) * s, c.z + (v.z - c.z) * s);
      }
      geos.push(gnarl(g, rad * 0.5, 14, seed + depth * 7 + geos.length, new THREE.Color('#5a4a3e'), 0.4));
      void total;
      if (depth < 2 && r() < 0.8) tips.push(curve.getPoint(0.5 + r() * 0.5));
      if (depth > 0) {
        const n = depth === 2 ? 4 : 2;
        for (let k = 0; k < n; k++) {
          const u = 0.3 + (k / n) * 0.6;
          const at = curve.getPoint(u);
          const nd = new THREE.Vector3(side * (0.3 + r() * 0.7), 0.6 + r() * 0.8, (r() - 0.5) * 0.8);
          branch(at, nd, len * (0.45 + r() * 0.2), rad * 0.6, depth - 1);
        }
      }
    };
    branch(new THREE.Vector3(side * 0.09, 0.12, -0.05), new THREE.Vector3(side * 0.9, 0.75, -0.2), 1.05, 0.06, 2);
    for (const tp of tips.slice(0, 9)) {
      const pts = [tp.clone()];
      const n = 4 + Math.floor(r() * 4);
      for (let i = 1; i <= n; i++) pts.push(new THREE.Vector3(tp.x + (r() - 0.5) * 0.04, tp.y - i * (0.05 + r() * 0.05), tp.z + (r() - 0.5) * 0.04));
      geos.push(gnarl(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.009, 4, false), 0.008, 30, pts.length + tp.x * 10, new THREE.Color('#4a1d18'), 0.3));
    }
    return geos;
  }, [side, seed]);

/** Deer skull: cranium + long snout + eye sockets + teeth. Faces +Z. */
const Skull: React.FC<MatProps & {eyeGlow: number; jaw: number}> = ({boneMat, eyeGlow, jaw}) => {
  const cranium = useMemo(() => {
    const g = new THREE.SphereGeometry(0.145, 24, 18);
    g.scale(0.95, 0.8, 1.2);
    return gnarl(g, 0.03, 9, 11, BONE, 0.45);
  }, []);
  const snout = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      pts.push(new THREE.Vector2(0.088 * (1 - u * 0.55) + 0.005, u * 0.5));
    }
    const g = new THREE.LatheGeometry(pts, 18);
    g.rotateX(Math.PI / 2);
    g.scale(1, 0.75, 1);
    return gnarl(g, 0.025, 11, 12, BONE, 0.45);
  }, []);
  const jawGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      pts.push(new THREE.Vector2(0.06 * (1 - u * 0.6) + 0.004, u * 0.34));
    }
    const g = new THREE.LatheGeometry(pts, 12);
    g.rotateX(Math.PI / 2);
    g.scale(1, 0.4, 1);
    return gnarl(g, 0.012, 14, 13, BONE, 0.4);
  }, []);
  const teeth = useMemo(() => {
    const g = new THREE.ConeGeometry(0.012, 0.05, 5);
    return gnarl(g, 0.003, 30, 14, BONE, 0.3);
  }, []);
  const socket = useMemo(() => new THREE.MeshStandardMaterial({color: '#050302', roughness: 1}), []);
  const eye = useMemo(() => new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), []);
  return (
    <group>
      <mesh geometry={cranium} material={boneMat} />
      <mesh geometry={snout} material={boneMat} position={[0, -0.04, 0.08]} rotation={[0.22, 0, 0]} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh material={socket} position={[s * 0.1, 0.02, 0.1]} scale={[0.8, 0.9, 1]}>
            <sphereGeometry args={[0.062, 12, 10]} />
          </mesh>
          <mesh material={eye} position={[s * 0.108, 0.02, 0.148]}>
            <sphereGeometry args={[0.016, 12, 10]} />
          </mesh>
          <pointLight position={[s * 0.105, 0.02, 0.175]} intensity={0.25 * eyeGlow} distance={0.25} color="#ffffff" />
        </group>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={'n' + s} material={socket} position={[s * 0.022, -0.035, 0.42]} rotation={[0.2, s * 0.15, 0]} scale={[0.35, 0.3, 2.6]}>
          <sphereGeometry args={[0.03, 8, 6]} />
        </mesh>
      ))}
      <group position={[0, -0.1, 0.12]} rotation={[0.25 + jaw, 0, 0]}>
        <mesh geometry={jawGeo} material={boneMat} position={[0, -0.03, 0.0]} />
        {[-0.04, -0.015, 0.015, 0.04].map((x, i) => (
          <mesh key={i} geometry={teeth} material={boneMat} position={[x, -0.0, 0.27 + (i % 2) * 0.03]} rotation={[Math.PI, 0, 0]} />
        ))}
      </group>
      {[-0.04, -0.015, 0.015, 0.04].map((x, i) => (
        <mesh key={i} geometry={teeth} material={boneMat} position={[x, -0.12, 0.32 + (i % 2) * 0.03]} />
      ))}
    </group>
  );
};

/** Emaciated torso: skin lathe with rib ridges + protruding rib tubes + spine. Hangs from chest joint (top) down to hips. */
const Torso: React.FC<MatProps & {breath: number}> = ({skinMat, breath}) => {
  const skin = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 30; i++) {
      const u = i / 30; // 0 = hips, 1 = shoulders
      // hips 0.15 -> waist 0.1 -> ribcage 0.27 -> sloping shoulders 0.17
      const r =
        u < 0.3 ? 0.15 - 0.05 * Math.sin((u / 0.3) * Math.PI * 0.5)
        : u < 0.72 ? 0.1 + 0.17 * Math.sin(((u - 0.3) / 0.42) * Math.PI * 0.5)
        : 0.27 - 0.1 * Math.pow((u - 0.72) / 0.28, 1.6);
      pts.push(new THREE.Vector2(Math.max(0.03, r), u * 0.85));
    }
    pts.push(new THREE.Vector2(0.12, 0.88), new THREE.Vector2(0.06, 0.9), new THREE.Vector2(0.001, 0.905));
    const g = new THREE.LatheGeometry(pts, 28);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const u = Math.min(1, y / 0.85);
      // flatten front-back, rib ridges on the ribcage area, sunken belly
      let zz = z * 0.68;
      const k = u > 0.38 ? 0.86 : 1; // skin sunk between the ribs
      p.setX(i, x * k);
      zz *= k;
      if (u < 0.38 && z > 0) zz *= 0.6; // starved belly
      p.setZ(i, zz);
    }
    g.translate(0, -0.85, 0);
    return gnarl(g, 0.025, 8, 21, SKIN, 0.4);
  }, []);
  const ribs = useMemo(() => {
    const out: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) {
      const y = -0.1 - k * 0.062;
      const w = 0.29 - Math.abs(k - 2.5) * 0.022;
      for (const s of [-1, 1]) {
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const a = 2.7 - (i / 12) * (k < 6 ? 2.5 : 1.6);
          const r0 = w * (0.92 + 0.08 * Math.sin((i / 12) * Math.PI));
          pts.push(new THREE.Vector3(s * Math.sin(a) * r0, y - (i / 12) * 0.11, Math.cos(a) * r0 * 0.7));
        }
        out.push(gnarl(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.014, 6, false), 0.006, 20, k * 2 + s, SKIN, 0.3));
      }
    }
    const st = [];
    for (let i = 0; i <= 6; i++) st.push(new THREE.Vector3(0, -0.12 - i * 0.065, 0.2 - i * 0.005));
    out.push(gnarl(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(st), 12, 0.02, 6, false), 0.008, 20, 99, SKIN, 0.3));
    const sp = [];
    for (let i = 0; i <= 10; i++) sp.push(new THREE.Vector3(0, -i * 0.085, -0.19 + Math.sin(i * 0.4) * 0.02));
    out.push(gnarl(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 30, 0.03, 6, false), 0.02, 25, 98, SKIN, 0.3));
    for (const sx of [-1, 1]) {
      // trapezius / shoulder blades
      const sh = gnarl(new THREE.SphereGeometry(0.11, 14, 10), 0.03, 7, 97 + sx, SKIN, 0.4);
      sh.scale(1.3, 0.7, 1.0);
      sh.translate(sx * 0.2, -0.06, -0.05);
      out.push(sh);
    }
    return out;
  }, []);
  return (
    <group scale={[1 + breath * 0.04, 1, 1 + breath * 0.06]}>
      <mesh geometry={skin} material={skinMat} />
      {ribs.map((g, i) => (
        <mesh key={i} geometry={g} material={skinMat} />
      ))}
    </group>
  );
};

/* ------------------------------------------------------------------ pose */
export type Pose = {
  hips: [number, number, number];
  hipY: number;
  spine: [number, number, number];
  neck: [number, number, number];
  head: [number, number, number];
  jaw: number;
  armL: [number, number, number];
  foreL: [number, number, number];
  handL: [number, number, number];
  armR: [number, number, number];
  foreR: [number, number, number];
  handR: [number, number, number];
  thighL: [number, number, number];
  shinL: [number, number, number];
  footL: [number, number, number];
  thighR: [number, number, number];
  shinR: [number, number, number];
  footR: [number, number, number];
  curl: number;
  breath: number;
};
export type WendigoAction = 'idle' | 'walk' | 'run' | 'lunge' | 'confused' | 'roar' | 'pierced' | 'stalk' | 'frozen';

const S = Math.sin;
/** Joint rotations (radians) for an action at local time t (s). p = 0..1 progress for one-shot actions. */
export const wendigoPose = (action: WendigoAction, t: number, p = 0): Pose => {
  const br = S(t * 2.2);
  const base: Pose = {
    hips: [0.15, 0, 0],
    hipY: 1.72,
    spine: [0.55, 0, 0],
    neck: [-0.15, 0, 0],
    head: [-0.25 + S(t * 0.9) * 0.05, S(t * 0.6) * 0.15, S(t * 1.3) * 0.06],
    jaw: 0.05 + Math.max(0, S(t * 0.7)) * 0.08,
    armL: [0.62 + S(t * 1.1) * 0.06, 0, 0.16],
    foreL: [0.3, 0, 0.04],
    handL: [0.15, 0, 0],
    armR: [0.62 + S(t * 1.1 + 1) * 0.06, 0, 0.16],
    foreR: [0.3, 0, 0.04],
    handR: [0.15, 0, 0],
    thighL: [-0.55, 0, 0.08],
    shinL: [1.05, 0, 0],
    footL: [-0.95, 0, 0],
    thighR: [-0.55, 0, -0.08],
    shinR: [1.05, 0, 0],
    footR: [-0.95, 0, 0],
    curl: 0.3 + S(t * 1.7) * 0.1,
    breath: br,
  };
  if (action === 'idle' || action === 'frozen') {
    if (action === 'frozen') {
      base.head = [-0.1, 0, 0.25];
      base.armL[0] = 0.75;
      base.armR[0] = 0.75;
      base.breath = br * 0.3;
    }
    return base;
  }
  if (action === 'walk' || action === 'run' || action === 'stalk') {
    const run = action === 'run';
    const f = run ? 2.6 : action === 'stalk' ? 0.8 : 1.1; // cycles per second
    const ph = t * f * Math.PI * 2;
    const amp = run ? 0.75 : 0.45;
    base.hipY = 1.72 - (run ? 0.18 : 0.04) + Math.abs(S(ph)) * (run ? 0.12 : 0.05);
    base.spine = [run ? 0.95 : 0.6, S(ph) * 0.08, 0];
    base.neck = [run ? -0.55 : -0.2, 0, 0];
    base.head = [run ? -0.35 : -0.25, S(ph) * 0.06, 0];
    base.thighL = [-0.55 + S(ph) * amp, 0, 0.08];
    base.thighR = [-0.55 - S(ph) * amp, 0, -0.08];
    base.shinL = [1.05 + Math.max(0, -S(ph + 0.6)) * amp * 1.2, 0, 0];
    base.shinR = [1.05 + Math.max(0, S(ph + 0.6)) * amp * 1.2, 0, 0];
    base.footL = [-0.95 - Math.max(0, S(ph)) * 0.3, 0, 0];
    base.footR = [-0.95 - Math.max(0, -S(ph)) * 0.3, 0, 0];
    base.armL = [(run ? 0.9 : 0.7) + S(ph) * amp * (run ? 1.1 : 0.7), 0, 0.2];
    base.armR = [(run ? 0.9 : 0.7) - S(ph) * amp * (run ? 1.1 : 0.7), 0, 0.2];
    base.foreL = [0.4 + Math.max(0, S(ph)) * 0.5, 0, 0];
    base.foreR = [0.4 + Math.max(0, -S(ph)) * 0.5, 0, 0];
    return base;
  }
  if (action === 'lunge') {
    // 0..0.35 anticipation, 0.35..0.6 strike, 0.6..1 follow-through
    const a = clamp01(p / 0.35);
    const s = clamp01((p - 0.35) / 0.25);
    base.hipY = 1.72 - a * 0.3 + s * 0.15;
    base.spine = [0.55 + a * 0.35 - s * 0.1, 0, 0];
    base.neck = [-0.15 - a * 0.4, 0, 0];
    base.head = [-0.4 - s * 0.2, 0, 0];
    base.jaw = 0.1 + s * 0.35;
    const back = a * (1 - s);
    base.armL = [0.62 - back * 1.3 + s * 2.2, 0, 0.5 - s * 0.3];
    base.armR = [0.62 - back * 1.3 + s * 2.0, 0, 0.5 - s * 0.3];
    base.foreL = [0.3 + back * 0.9 - s * 0.2, 0, 0];
    base.foreR = [0.3 + back * 0.9 - s * 0.2, 0, 0];
    base.thighL = [-0.55 - a * 0.5 + s * 0.9, 0, 0.1];
    base.thighR = [-0.55 - a * 0.5 - s * 0.3, 0, -0.1];
    base.shinL = [1.05 + a * 0.6 - s * 0.6, 0, 0];
    base.shinR = [1.05 + a * 0.6, 0, 0];
    base.curl = 0.1 + s * 0.6;
    return base;
  }
  if (action === 'confused') {
    const jerk = Math.round(S(t * 1.3) * 2) / 2;
    base.head = [-0.15, jerk * 0.5, jerk * 0.4 + S(t * 9) * 0.03];
    base.neck = [-0.1, jerk * 0.2, 0];
    base.spine = [0.45, -jerk * 0.15, 0];
    base.armL = [0.9, 0, 0.45];
    base.armR = [0.9, 0, 0.45];
    base.foreL = [1.0, 0, 0];
    base.foreR = [1.0, 0, 0];
    base.curl = 0.6;
    return base;
  }
  if (action === 'roar') {
    const r = clamp01(p / 0.3);
    base.spine = [0.35 - r * 0.2, 0, 0];
    base.neck = [-0.3 - r * 0.2, 0, 0];
    base.head = [-0.6 * r - 0.2, S(t * 30) * 0.03 * r, 0];
    base.jaw = 0.1 + r * 0.55;
    base.armL = [0.6 + 0.6 * r, 0, 0.5 + r * 0.6];
    base.armR = [0.6 + 0.6 * r, 0, 0.5 + r * 0.6];
    base.foreL = [0.8, 0, 0];
    base.foreR = [0.8, 0, 0];
    base.curl = 0.8;
    return base;
  }
  // pierced: arched back, arms flung, trembling
  const k = clamp01(p / 0.15);
  const tr = S(t * 47) * 0.04;
  base.hipY = 1.72 - 0.1 * k;
  base.spine = [0.55 - 0.75 * k + tr, 0, 0];
  base.neck = [-0.4 * k, 0, tr];
  base.head = [-0.7 * k, tr, 0];
  base.jaw = 0.6 * k;
  base.armL = [0.62 + 1.4 * k, 0, 0.2 + 0.9 * k + tr];
  base.armR = [0.62 + 1.6 * k, 0, 0.2 + 0.9 * k - tr];
  base.foreL = [0.5, 0, 0];
  base.foreR = [0.5, 0, 0];
  base.curl = 0.9;
  return base;
};

/* ------------------------------------------------------------------ assembled creature */
const Arm: React.FC<{side: 1 | -1; arm: [number, number, number]; fore: [number, number, number]; hand: [number, number, number]; curl: number; skinMat: THREE.Material; clawMat: THREE.Material}> = ({
  side,
  arm,
  fore,
  hand,
  curl,
  skinMat,
  clawMat,
}) => (
  <group position={[side * 0.31, -0.08, 0]}>
    <Seg len={0.95} r0={0.065} r1={0.04} seed={31 + side} mat={skinMat} rot={[-arm[0], arm[1], side * Math.abs(arm[2])]}>
      <Seg len={0.95} r0={0.05} r1={0.03} seed={41 + side} mat={skinMat} rot={[-fore[0], fore[1], side * Math.abs(fore[2])]}>
        <Seg len={0.22} r0={0.045} r1={0.05} seed={51 + side} mat={skinMat} rot={[-hand[0], hand[1], 0]}>
          {[-0.045, -0.015, 0.015, 0.045].map((x, i) => (
            <group key={i} position={[x * 1.2, 0.02, 0.0]}>
              <Seg len={0.22 + (i === 1 || i === 2 ? 0.06 : 0)} r0={0.016} r1={0.012} seed={61 + i + side * 7} mat={skinMat} rot={[-curl * 0.6, 0, (x / 0.045) * 0.12 * side]}>
                <Claw len={0.24} seed={71 + i} mat={clawMat} rot={[-curl * 0.5, 0, 0]} />
              </Seg>
            </group>
          ))}
        </Seg>
      </Seg>
    </Seg>
  </group>
);

const Leg: React.FC<{side: 1 | -1; thigh: [number, number, number]; shin: [number, number, number]; foot: [number, number, number]; skinMat: THREE.Material; clawMat: THREE.Material}> = ({
  side,
  thigh,
  shin,
  foot,
  skinMat,
  clawMat,
}) => (
  <group position={[side * 0.13, -0.02, 0]}>
    <Seg len={0.78} r0={0.09} r1={0.05} seed={81 + side} mat={skinMat} rot={[thigh[0], thigh[1], side * Math.abs(thigh[2])]}>
      <Seg len={0.82} r0={0.055} r1={0.035} seed={91 + side} mat={skinMat} rot={shin}>
        <Seg len={0.42} r0={0.04} r1={0.03} seed={101 + side} mat={skinMat} rot={foot}>
          {[-0.03, 0, 0.03].map((x, i) => (
            <group key={i} position={[x, 0, 0]} rotation={[1.2, 0, 0]}>
              <Claw len={0.16} seed={111 + i} mat={clawMat} rot={[0, 0, 0]} />
            </group>
          ))}
        </Seg>
      </Seg>
    </Seg>
  </group>
);

export const Wendigo: React.FC<{pose: Pose; eyeGlow?: number; emissive?: number; opacity?: number}> = ({pose, eyeGlow = 0.6, emissive = 0, opacity = 1}) => {
  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: makeTex('skin', 1),
        bumpMap: makeTex('bump', 2),
        bumpScale: 3,
        roughness: 0.88,
        metalness: 0.0,
        emissive: new THREE.Color('#ff3018'),
        emissiveIntensity: 0,
        transparent: true,
      }),
    [],
  );
  const boneMat = useMemo(() => new THREE.MeshStandardMaterial({vertexColors: true, map: makeTex('bone', 3), bumpMap: makeTex('bump', 4), bumpScale: 2, roughness: 0.75, emissive: new THREE.Color('#ffd0a0'), emissiveIntensity: 0, transparent: true}), []);
  const clawMat = useMemo(() => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.4, metalness: 0.1, transparent: true}), []);
  const antlerMat = useMemo(() => new THREE.MeshStandardMaterial({vertexColors: true, bumpMap: makeTex('bump', 5), bumpScale: 2.5, roughness: 0.85, transparent: true}), []);
  for (const m of [skinMat, boneMat, clawMat, antlerMat]) {
    m.opacity = opacity;
    m.depthWrite = opacity > 0.98;
  }
  skinMat.emissiveIntensity = emissive;
  boneMat.emissiveIntensity = 0.06 + emissive;
  const antL = useAntler(-1, 5);
  const antR = useAntler(1, 9);
  return (
    <group position={[0, pose.hipY, 0]} rotation={pose.hips}>
      {/* pelvis */}
      <mesh material={skinMat} scale={[1.25, 0.7, 0.9]}>
        <sphereGeometry args={[0.13, 14, 10]} />
      </mesh>
      <Leg side={-1} thigh={pose.thighL} shin={pose.shinL} foot={pose.footL} skinMat={skinMat} clawMat={clawMat} />
      <Leg side={1} thigh={pose.thighR} shin={pose.shinR} foot={pose.footR} skinMat={skinMat} clawMat={clawMat} />
      {/* spine -> chest (rotate so torso grows upward) */}
      <group rotation={pose.spine}>
        <group position={[0, 0.85, 0]}>
          <Torso skinMat={skinMat} boneMat={boneMat} breath={pose.breath} />
          <Arm side={-1} arm={pose.armL} fore={pose.foreL} hand={pose.handL} curl={pose.curl} skinMat={skinMat} clawMat={clawMat} />
          <Arm side={1} arm={pose.armR} fore={pose.foreR} hand={pose.handR} curl={pose.curl} skinMat={skinMat} clawMat={clawMat} />
          {/* neck: points up/forward */}
          <group rotation={pose.neck}>
            <group rotation={[Math.PI, 0, 0]}>
              <Seg len={0.32} r0={0.085} r1={0.06} seed={121} mat={skinMat} knob={false}>
                <group rotation={[Math.PI, 0, 0]}>
                  <group rotation={pose.head} position={[0, 0.06, 0.04]}>
                    <Skull skinMat={skinMat} boneMat={boneMat} eyeGlow={eyeGlow} jaw={pose.jaw} />
                    {antL.map((g, i) => (
                      <mesh key={'l' + i} geometry={g} material={antlerMat} />
                    ))}
                    {antR.map((g, i) => (
                      <mesh key={'r' + i} geometry={g} material={antlerMat} />
                    ))}
                  </group>
                </group>
              </Seg>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
