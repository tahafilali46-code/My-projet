import React from 'react';
import {AbsoluteFill, Img, Sequence, staticFile, useVideoConfig} from 'remotion';
import {EpisodeConfig, SceneSpec, TimedScene} from '../types';
import {BLUE, H, RED, W, clamp, ease, hit, lerp} from '../lib';
import {Embers, Fade, Flash, Fog, Shake, Vignette, useT} from '../components/fx';
import {CrowOrbit, SharinganEye} from '../components/shapes';
import {CharacterArt, EyeGlow, Interior} from '../components/world';
import {WendigoScene} from '../three/Stage';
import {ItachiRig} from '../three/ItachiRig';
import {Roulette} from '../components/Roulette';
import {BigText, FONT, FONT2, TitleBlock} from '../components/text';
import {SHOTS} from './shots';

type SceneProps = {ep: EpisodeConfig; spec: SceneSpec; ts: TimedScene};
const rel = (ts: TimedScene, x: number) => x - ts.start;

/* ------------------------------------------------------------------ roulette */
export const RouletteScene: React.FC<SceneProps> = ({ep, spec, ts}) => {
  const t = useT();
  const spin = ep.roulette[spec.spin!];
  const isN = spec.spin === 'nightmareSpin';
  const col = isN ? RED : BLUE;
  const imp = spin.impactAt;
  const k = hit(t, imp, 3.5);
  const [label, name] = spec.title ?? [];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Shake amount={k * 18}>
        <AbsoluteFill style={{transformOrigin: isN ? '50% 25%' : '50% 75%', transform: `scale(${lerp(t, 0, ts.duration, 1, 1.035) + k * 0.04})`}}>
          <Roulette ep={ep} spin={spin} dim={isN ? {top: 0, middle: 0, bottom: 0.82} : {top: 0.86, middle: 0, bottom: 0}} />
        </AbsoluteFill>
        {/* atmosphere glow on the active reel */}
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 80% 22% at 50% ${isN ? 30 : 66}%, ${isN ? 'rgba(255,20,20,' : 'rgba(30,120,255,'}${0.12 + 0.35 * k}) , rgba(0,0,0,0) 75%)`,
            mixBlendMode: 'screen',
          }}
        />
      </Shake>
      <Flash v={k * 0.55} color={col} blend="screen" />
      <Embers count={30} color={isN ? '255,40,20' : '60,140,255'} rise={60} />
      {label && name && <TitleBlock label={label} name={name} color={col} y={isN ? 1150 : 360} labelAt={0.2} nameAt={imp} size={170} />}
      <Vignette strength={0.55} />
      <Fade v={lerp(t, 0, 0.15, 1, 0)} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ character reveal */
export const RevealScene: React.FC<SceneProps> = ({ep, spec, ts}) => {
  const t = useT();
  const isN = spec.who === 'nightmare';
  const c = isN ? ep.nightmare : ep.savior;
  const col = isN ? RED : BLUE;
  const dur = ts.duration;
  const w = 1240;
  const left = (W - w) / 2;
  const top = isN ? 330 : 430;
  const eyeCut = isN ? dur + 1 : dur - 0.75; // savior reveal ends on a Sharingan close-up
  const z = lerp(t, 0, eyeCut, 1, isN ? 1.55 : 1.9, ease.inOut);
  const flick = 0.88 + 0.12 * Math.sin(t * 13) * Math.sin(t * 7.3);
  const [name, ability] = spec.title ?? [c.name, c.ability];
  if (t >= eyeCut) {
    const lt = t - eyeCut;
    return (
      <AbsoluteFill style={{background: '#000'}}>
        <div style={{position: 'absolute', left: -240, top: 180, width: 1560, height: 1560, transform: `scale(${lerp(lt, 0, 0.75, 1.15, 1)})`}}>
          <SharinganEye spin={lt * 300} open={lerp(lt, 0, 0.2, 0.3, 1)} />
        </div>
        <Flash v={hit(lt, 0, 7) * 0.6} color="#ff1010" blend="screen" />
        <Vignette strength={0.9} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {/* back-light */}
      <AbsoluteFill style={{background: `radial-gradient(ellipse 55% 40% at 50% 48%, ${isN ? 'rgba(160,0,0,0.55)' : 'rgba(20,70,200,0.5)'}, rgba(0,0,0,0) 70%)`}} />
      <AbsoluteFill style={{filter: `brightness(${flick})`, opacity: lerp(t, 0, 0.5, 0, 1)}}>
        {isN ? (
          <WendigoScene
            cam={{pos: [0, lerp(t, 0, eyeCut, 2.3, 2.6, ease.inOut), lerp(t, 0, eyeCut, 7.6, 3.4, ease.inOut)], target: [0, lerp(t, 0, eyeCut, 2.75, 2.55, ease.inOut), 0.3], fov: 40}}
            actor={{action: 'roar', t, p: lerp(t, 1.4, 2.4, 0, 1) * (1 - lerp(t, 3.2, 4.2, 0, 1)) * 0.75, eyeGlow: lerp(t, 0.8, 1.6, 0.2, 1.4)}}
            light="reveal"
          />
        ) : (
          <ItachiRig c={c} width={w} left={left} top={top} zoom={z} pose={{t, glow: lerp(t, 0.8, 1.6, 0, 0.7), blinkAt: [0.6], headTilt: lerp(t, 0, 1.5, 0.05, 0, ease.out), arm: Math.sin(t * 0.8) * 0.05}} />
        )}
      </AbsoluteFill>
      {!isN && <CrowOrbit cx={540} cy={880} rx={560} ry={260} count={9} seed={8} size={120} rim="rgba(80,150,255,0.7)" />}
      <Fog y={1350} height={600} opacity={0.75} color={isN ? 'rgb(160,20,20)' : 'rgb(40,90,200)'} speed={22} />
      {isN && <Embers count={35} color="255,40,20" />}
      <AbsoluteFill style={{background: isN ? 'rgba(255,0,0,0.06)' : 'rgba(0,80,255,0.1)', mixBlendMode: 'overlay'}} />
      {/* title */}
      <div style={{position: 'absolute', top: 175, width: '100%', textAlign: 'center', opacity: lerp(t, 0.3, 0.6, 0, 1)}}>
        <div
          style={{
            fontFamily: FONT,
            fontSize: name.length > 10 ? 120 : 160,
            color: col,
            letterSpacing: 3,
            transform: `scale(${lerp(t, 0.3, 0.6, 1.3, 1, ease.out)})`,
            WebkitTextStroke: '4px rgba(0,0,0,0.8)',
            paintOrder: 'stroke fill',
            textShadow: `0 0 30px ${col}, 0 0 80px ${col}, 0 8px 20px #000`,
          }}
        >
          {name}
        </div>
        <div
          style={{
            display: 'inline-block',
            marginTop: 10,
            padding: '8px 28px',
            fontFamily: FONT2,
            fontWeight: 700,
            fontSize: 44,
            letterSpacing: 12,
            color: '#fff',
            border: `3px solid ${col}`,
            background: 'rgba(0,0,0,0.55)',
            boxShadow: `0 0 24px ${col}`,
            opacity: lerp(t, 0.8, 1.1, 0, 1),
          }}
        >
          {ability}
        </div>
      </div>
      <Vignette strength={0.85} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ result */
export const ResultScene: React.FC<SceneProps> = ({ep, spec, ts}) => {
  const t = useT();
  const b = ts.beats.map((x) => ({...x, start: rel(ts, x.start), end: rel(ts, x.end), ls: rel(ts, x.lineStart ?? x.start), le: rel(ts, x.lineEnd ?? x.end)}));
  const doorAt = b[3].start; // "But if you heard your mother's voice..."
  const finalAt = b[4].le; // after "Would you have opened it?"
  const knocks = [finalAt + 0.5, finalAt + 1.12, finalAt + 1.74];
  const knock = knocks.reduce((a, k) => a + hit(t, k, 12), 0);
  const status = spec.status ?? [];
  const card = (who: 'nightmare' | 'savior', x: number) => {
    const c = who === 'nightmare' ? ep.nightmare : ep.savior;
    const col = who === 'nightmare' ? RED : BLUE;
    const focusBeat = who === 'nightmare' ? b[1] : b[2];
    const hl = t > focusBeat.ls && t < focusBeat.end ? 1 : 0;
    const appear = lerp(t, who === 'nightmare' ? 0.1 : 0.3, (who === 'nightmare' ? 0.1 : 0.3) + 0.5, 0, 1, ease.out);
    return (
      <div
        style={{
          position: 'absolute',
          left: x,
          top: 300,
          width: 450,
          height: 580,
          overflow: 'hidden',
          borderRadius: 18,
          border: `5px solid ${col}`,
          boxShadow: `0 0 ${30 + hl * 40}px ${col}, inset 0 0 40px rgba(0,0,0,0.9)`,
          opacity: appear,
          transform: `translateY(${(1 - appear) * 60}px) scale(${1 + hl * 0.04})`,
          background: '#000',
        }}
      >
        <Img
          src={staticFile(c.image.replace(/^assets\//, ''))}
          style={{width: 450, filter: who === 'nightmare' ? `grayscale(${lerp(t, 0.8, 1.6, 0, 0.85)}) brightness(0.75)` : 'brightness(1)'}}
        />
        <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,0) 55%, ${who === 'nightmare' ? 'rgba(120,0,0,0.7)' : 'rgba(0,40,140,0.7)'})`}} />
        {who === 'nightmare' && (
          <div
            style={{
              position: 'absolute',
              left: 40,
              top: 250,
              padding: '6px 22px',
              border: `6px solid ${RED}`,
              color: RED,
              fontFamily: FONT,
              fontSize: 84,
              transform: `rotate(-14deg) scale(${lerp(t, 0.9, 1.15, 2, 1, ease.out)})`,
              opacity: lerp(t, 0.9, 1.0, 0, 0.95),
              background: 'rgba(0,0,0,0.35)',
            }}
          >
            SEALED
          </div>
        )}
      </div>
    );
  };
  const row = (i: number, x: number, at: number) => {
    const [k, v, c] = status[i] ?? ['', '', 'white'];
    const col = c === 'red' ? RED : c === 'blue' ? BLUE : '#fff';
    return (
      <div style={{position: 'absolute', left: x, width: 450, top: 905 + (i % 2) * 70, textAlign: 'center', opacity: lerp(t, at, at + 0.3, 0, 1), fontFamily: FONT2, fontWeight: 700, fontSize: 38, letterSpacing: 3, color: '#ddd', textShadow: '0 2px 8px #000'}}>
        {k}: <span style={{color: col, textShadow: `0 0 14px ${col}`}}>{v}</span>
      </div>
    );
  };
  const survivedAt = b[0].ls;
  const ys = status[4];
  const fadeToDoor = lerp(t, doorAt - 0.2, doorAt + 0.6, 0, 1);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <AbsoluteFill style={{opacity: 1 - fadeToDoor}}>
        <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(120,0,0,0.45), rgba(0,0,0,0.9) 50%, rgba(0,40,140,0.45))'}} />
        <Fog y={1150} height={700} opacity={0.4} color="rgb(110,110,130)" />
        <div style={{position: 'absolute', top: 150, width: '100%', textAlign: 'center', fontFamily: FONT2, fontWeight: 700, fontSize: 48, letterSpacing: 16, color: '#fff', opacity: lerp(t, 0, 0.4, 0, 1), textShadow: '0 0 16px rgba(255,255,255,0.4)'}}>
          SURVIVAL RESULT
        </div>
        {card('nightmare', 70)}
        {card('savior', 560)}
        {row(0, 70, 0.5)}
        {row(1, 70, 0.8)}
        {row(2, 560, 0.65)}
        {row(3, 560, 0.95)}
        {ys && (
          <div style={{position: 'absolute', top: 1080, width: '100%', textAlign: 'center'}}>
            <div style={{fontFamily: FONT2, fontWeight: 700, fontSize: 44, letterSpacing: 10, color: '#ddd', opacity: lerp(t, survivedAt - 0.2, survivedAt, 0, 1)}}>{ys[0]}</div>
            <div
              style={{
                fontFamily: FONT,
                fontSize: 150,
                color: '#fff',
                letterSpacing: 4,
                opacity: lerp(t, survivedAt, survivedAt + 0.1, 0, 1),
                transform: `scale(${lerp(t, survivedAt, survivedAt + 0.25, 1.8, 1, ease.out)})`,
                textShadow: `0 0 30px ${BLUE}, 0 0 80px ${BLUE}, 0 8px 20px #000`,
                WebkitTextStroke: '4px rgba(0,0,0,0.8)',
                paintOrder: 'stroke fill',
              }}
            >
              {ys[1]}
            </div>
          </div>
        )}
      </AbsoluteFill>
      {fadeToDoor > 0 && (
        <AbsoluteFill style={{opacity: fadeToDoor}}>
          <Shake amount={knock * 9}>
            <Interior zoom={lerp(t, doorAt, ts.duration, 1.0, 1.35) + knock * 0.01} focusY={1050} feet={1} dark={0.35} />
          </Shake>
          <BigText text={spec.finalText ?? ''} color="#fff" glow={RED} y={520} at={b[4].ls} size={128} />
          <Vignette strength={0.95} />
        </AbsoluteFill>
      )}
      <Fade v={t > ts.duration - 0.12 ? 1 : 0} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ story */
export const StoryScene: React.FC<SceneProps> = ({ep, ts}) => {
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {ts.beats.map((b, i) => {
        const Shot = b.shot ? SHOTS[b.shot] : undefined;
        if (!Shot) throw new Error(`Unknown shot "${b.shot}" in scene ${ts.id}`);
        const from = Math.round((b.start - ts.start) * fps);
        const to = Math.round((b.end - ts.start) * fps);
        return (
          <Sequence key={i} from={from} durationInFrames={Math.max(1, to - from)} name={b.shot ?? undefined}>
            <Shot ep={ep} dur={b.end - b.start} lineStart={(b.lineStart ?? b.start) - b.start} lineEnd={(b.lineEnd ?? b.end) - b.start} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

export const SCENE_TYPES: Record<string, React.FC<SceneProps>> = {
  roulette: RouletteScene,
  reveal: RevealScene,
  result: ResultScene,
  story: StoryScene,
};

export {H, clamp};
