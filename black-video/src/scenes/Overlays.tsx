/** What appears on screen in each scene. Texts and timings come from UI in script.ts. */
import React from 'react';
import {interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FPS, SceneId, UI} from '../script';
import {C, FONT} from '../theme';
import {Timeline, characterX, wordFrame} from '../timeline';
import {Bar, BigNumber, Card, CheckRow, Ghost, Heart, Padlock, Pill, useLife} from '../components/ui';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

type P = {tl: Timeline; files: string[]};

const useScene = (tl: Timeline) => {
  const at = (id: SceneId, seconds = 0) => tl.byId[id].from + Math.round(seconds * FPS);
  const end = (id: SceneId) => tl.byId[id].to;
  return {at, end};
};

const Positioned: React.FC<{x: number; y: number; children?: React.ReactNode; style?: React.CSSProperties}> = ({x, y, children, style}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', ...style}}>{children}</div>
);

// ---------------- behind the character ----------------

export const BehindOverlays: React.FC<P> = ({tl, files}) => {
  const frame = useCurrentFrame();
  const {at, end} = useScene(tl);

  // scene 8: one small ghost walks away on "If they leave"
  const leaveF = wordFrame(tl.byId.letgo, UI.letgo.leaveOnWord);
  const leaveDur = Math.round(UI.letgo.walkSeconds * FPS);
  const leavingX = interpolate(frame, [leaveF, leaveF + leaveDur], [UI.friends.ghostsX[1], 2150], clamp);
  const leaving = frame >= leaveF && frame < leaveF + leaveDur;

  const lonelyDim = 1; // keep the crowd visible in the dark lonely scene
  const noriX = characterX(tl, frame); // ghosts keep their distance from Nori

  return (
    <>
      <Hook tl={tl} />
      {/* 3: two people talking about you */}
      {UI.depressed.ghostsX.map((x, i) => (
        <Ghost key={`d${i}`} x={x} inF={at('depressed', UI.depressed.ghostsIn + i * 0.15)} outF={end('depressed')} mirror={i === 1} files={files} seed={i} avoidX={noriX} />
      ))}

      {/* 7-8: two real friends */}
      <Ghost x={UI.friends.ghostsX[0]} inF={at('friends', UI.friends.ghostsIn[0])} outF={end('letgo')} files={files} seed={3} avoidX={noriX} />
      <Ghost
        x={leavingX}
        inF={at('friends', UI.friends.ghostsIn[1])}
        outF={leaveF + leaveDur}
        avoidX={noriX}
        files={files}
        seed={4}
        hop={leaving}
        alpha={interpolate(frame, [leaveF + leaveDur * 0.3, leaveF + leaveDur], [1, 0], clamp)}
      />

      {/* 10-11: the people you are strong for (they turn away in 11) */}
      {UI.strong.ghostsX.map((x, i) => (
        <Ghost
          key={`s${i}`}
          x={x}
          inF={at('strong', UI.strong.ghostsIn[i])}
          outF={end('nobody')}
          files={files}
          seed={5 + i}
          mirror={frame >= at('nobody', UI.nobody.ghostsTurnAt + i * 0.2)}
          dim={0.9}
          avoidX={noriX}
        />
      ))}

      {/* 15: surrounded by people, still lonely */}
      {UI.lonely.ghostsX.map((x, i) => (
        <Ghost key={`l${i}`} x={x} inF={at('lonely', UI.lonely.firstIn + i * UI.lonely.stagger)} outF={end('lonely')} files={files} seed={8 + i} dim={lonelyDim} mirror={x > 960} avoidX={noriX} />
      ))}
    </>
  );
};

// ---------------- in front of the character ----------------

export const FrontOverlays: React.FC<P> = ({tl}) => {
  return (
    <>
      <Secret tl={tl} />
      <Depressed tl={tl} />
      <Tired tl={tl} />
      <Prove tl={tl} />
      <Described tl={tl} />
      <Friends tl={tl} />
      <NotClose tl={tl} />
      <Strong tl={tl} />
      <Nobody tl={tl} />
      <Trust tl={tl} />
      <Silent tl={tl} />
      <Reveal tl={tl} />
      <Lonely tl={tl} />
      <Comment tl={tl} />
    </>
  );
};

type T = {tl: Timeline};

const PIVOT_DROP = 60; // fan pivot sits this far below the cards

const Hook: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {at, end} = useScene(tl);
  const u = UI.hook;
  const outF = end('hook');
  const life = useLife(at('hook', u.appearAt), outF, 8);
  if (frame >= outF) return null;

  const t = frame / fps;
  const n = u.swatches.length;
  const pickIdx = n - 1; // BLACK
  const openF = at('hook', u.openStart);
  const openDur = Math.round((u.openEnd - u.openStart) * FPS);
  const open = spring({frame: frame - openF, fps, durationInFrames: openDur, config: {damping: 13, stiffness: 120}});
  const pickF = at('hook', u.pickAt);
  const pick = spring({frame: frame - pickF, fps, config: {damping: 14, stiffness: 140}});
  const badgeF = at('hook', u.badgeAt);
  const badge = frame < badgeF ? 0 : spring({frame: frame - badgeF, fps, config: {damping: 8, stiffness: 220}});
  const enter = interpolate(frame, [at('hook', u.appearAt), at('hook', u.appearAt) + 8], [40, 0], clamp);
  const dim = interpolate(frame, [pickF, pickF + 10], [1, u.dimTo], clamp);

  const target = (i: number) => -u.spread + (2 * u.spread * i) / (n - 1);

  // orbit: tilted ellipse that slowly turns, with a bright dot travelling on it
  const o = u.orbit;
  const turn = (t / o.secondsPerTurn) * Math.PI * 2;
  const tilt = -10 + 6 * Math.sin(turn * 0.5);
  const dotX = u.pivotX + o.rx * Math.cos(turn);
  const dotY = o.cy + o.ry * Math.sin(turn);
  const orbitOpacity = interpolate(frame, [openF, openF + 15], [0, 1], clamp) * life;
  const orbitSvg = (front: boolean) => (
    <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: orbitOpacity}}>
      <g transform={`rotate(${tilt} ${u.pivotX} ${o.cy})`}>
        {!front && (
          <ellipse cx={u.pivotX} cy={o.cy} rx={o.rx} ry={o.ry} fill="none" stroke={C.teal} strokeOpacity={0.45} strokeWidth={2}
            strokeDasharray="6 10" strokeDashoffset={-t * 30} />
        )}
        {front === Math.sin(turn) > 0 && (
          <circle cx={dotX} cy={dotY} r={6} fill={C.teal} style={{filter: `drop-shadow(0 0 8px ${C.teal})`}} />
        )}
      </g>
    </svg>
  );

  const card = (i: number) => {
    const sw = u.swatches[i];
    const isPick = i === pickIdx;
    let rot = target(i) * open;
    let lift = 0;
    let scale = 1;
    if (isPick) {
      rot = interpolate(pick, [0, 1], [rot, 0]);
      lift = u.pickRise * pick;
      scale = interpolate(pick, [0, 1], [1, u.pickScale]);
    }
    return (
      <div
        key={sw.name}
        style={{
          position: 'absolute',
          left: u.pivotX - u.cardW / 2,
          top: u.pivotY - u.cardH,
          width: u.cardW,
          height: u.cardH,
          transformOrigin: `50% calc(100% + ${PIVOT_DROP}px)`,
          transform: `translateY(${enter - lift}px) rotate(${rot}deg) scale(${scale})`,
          opacity: (isPick ? 1 : dim) * life,
          zIndex: isPick && pick > 0.05 ? 20 : i,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 16,
            background: `linear-gradient(160deg, rgba(255,255,255,0.18), rgba(255,255,255,0) 40%), ${sw.color}`,
            border: `3px solid ${sw.name === 'BLACK' ? C.cardBorder : 'rgba(255,255,255,0.25)'}`,
            boxShadow: '0 12px 30px rgba(0,0,0,0.55)',
            overflow: 'hidden',
            boxSizing: 'border-box',
          }}
        >
          <div style={{height: 34, background: '#F4F5FA', display: 'flex', alignItems: 'center', justifyContent: isPick ? 'center' : 'flex-start', paddingLeft: isPick ? 0 : 9, fontFamily: FONT, fontWeight: 800, fontSize: 13, letterSpacing: 1, color: '#1A1D33'}}>
            {sw.name}
          </div>
        </div>
        {isPick && badge > 0 && (
          <div
            style={{
              position: 'absolute',
              right: -20,
              top: -20,
              width: 46,
              height: 46,
              borderRadius: 23,
              background: C.teal,
              border: '3px solid #08091A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `scale(${badge})`,
              boxShadow: `0 0 16px rgba(61,214,196,0.7)`,
            }}
          >
            <Heart size={22} fill="#FFFFFF" />
          </div>
        )}
      </div>
    );
  };

  // pulsing glow behind the picked card
  const glowOp = pick * (0.45 + 0.2 * Math.sin(t * Math.PI * 1.4)) * life;
  const pickedCenterY = u.pivotY - u.pickRise - (u.cardH * u.pickScale) / 2;

  return (
    <>
      {orbitSvg(false)}
      <div
        style={{
          position: 'absolute',
          left: u.pivotX - 260,
          top: pickedCenterY - 260,
          width: 520,
          height: 520,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(61,214,196,0.55) 0%, rgba(61,214,196,0.15) 40%, rgba(61,214,196,0) 68%)',
          opacity: glowOp,
          transform: `scale(${1 + 0.06 * Math.sin(t * Math.PI * 1.4)})`,
        }}
      />
      <div style={{position: 'absolute', inset: 0}}>{u.swatches.map((_, i) => card(i))}</div>
      {orbitSvg(true)}
      <Pill text={u.pill} x={u.pivotX} y={pickedCenterY - (u.cardH * u.pickScale) / 2 - 62} inF={at('hook', u.pillAt)} outF={outF} />
    </>
  );
};

const Secret: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {at, end} = useScene(tl);
  const u = UI.secret;
  const inF = at('secret', u.lockIn);
  const outF = end('secret');
  const op = useLife(inF, outF, 10);
  if (frame < inF || frame >= outF) return null;
  const pulse = 1 + 0.035 * Math.sin(((frame - inF) / FPS) * Math.PI * 2);
  return (
    <>
      <Positioned x={u.lockX} y={u.lockY} style={{opacity: op, transform: `translate(-50%, -50%) scale(${pulse})`}}>
        <Padlock size={210} glow={0.5 + 0.5 * Math.sin(((frame - inF) / FPS) * Math.PI * 2)} />
      </Positioned>
      <Pill text={u.pill} x={u.lockX} y={u.lockY - 200} inF={at('secret', u.pillIn)} outF={outF} />
    </>
  );
};

const Depressed: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {at, end} = useScene(tl);
  const u = UI.depressed;
  const inF = at('depressed', u.bubbleIn);
  const outF = end('depressed');
  const op = useLife(inF, outF);
  if (frame < inF || frame >= outF) return null;
  const s = spring({frame: frame - inF, fps, config: {damping: 11, stiffness: 180}});
  const cx = (u.ghostsX[0] + u.ghostsX[1]) / 2;
  return (
    <Positioned x={cx} y={320} style={{opacity: op, transform: `translate(-50%, -50%) scale(${0.8 + 0.2 * s})`}}>
      <div style={{position: 'relative', padding: '22px 44px', borderRadius: 22, background: C.card, border: `3px solid ${C.cardBorder}`, boxShadow: '0 16px 40px rgba(0,0,0,0.5)'}}>
        <div style={{fontFamily: FONT, fontStyle: 'italic', fontWeight: 600, fontSize: 50, color: C.white}}>{u.bubble}</div>
        <div style={{position: 'absolute', left: '50%', bottom: -20, width: 34, height: 34, background: '#101326', borderRight: `3px solid ${C.cardBorder}`, borderBottom: `3px solid ${C.cardBorder}`, transform: 'translateX(-50%) rotate(45deg)'}} />
      </div>
    </Positioned>
  );
};

const Tired: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {at, end} = useScene(tl);
  const u = UI.tired;
  const pct = interpolate(frame, [at('tired', u.drainStart), at('tired', u.drainEnd)], [u.drainFrom, u.drainTo], clamp);
  const color = pct < u.redBelow ? C.red : C.teal;
  const outF = end('tired');
  return (
    <>
      <Card title={u.card} x={1130} y={300} w={520} h={250} inF={at('tired', u.cardIn)} outF={outF}>
        <div style={{display: 'flex', alignItems: 'center', gap: 30, marginTop: 20}}>
          <div style={{position: 'relative', width: 250, height: 120, border: `6px solid ${C.white}`, borderRadius: 20, padding: 8, boxSizing: 'border-box'}}>
            <div style={{width: `${pct}%`, height: '100%', borderRadius: 10, background: color, boxShadow: `0 0 20px ${color}`}} />
            <div style={{position: 'absolute', right: -22, top: 34, width: 14, height: 40, borderRadius: 6, background: C.white}} />
          </div>
          <BigNumber text={`${Math.round(pct)}%`} color={color} />
        </div>
      </Card>
      <Pill text={u.pill} x={1390} y={u.pillY} inF={at('tired', u.pillIn)} outF={outF} size={32} />
    </>
  );
};

const Prove: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {at, end} = useScene(tl);
  const u = UI.prove;
  return (
    <Card title={u.card} x={1110} y={300} w={600} h={300} inF={at('prove', u.cardIn)} outF={end('prove')}>
      <div style={{display: 'flex', justifyContent: 'space-around', marginTop: 34}}>
        {u.numbersIn.map((s, i) => {
          const inF = at('prove', s);
          const pop = frame < inF ? 0 : spring({frame: frame - inF, fps, config: {damping: 9, stiffness: 220}});
          return (
            <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, transform: `scale(${pop})`}}>
              <div style={{width: 110, height: 110, borderRadius: 55, border: `5px solid ${C.teal}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 56, color: C.white, boxShadow: `0 0 24px rgba(61,214,196,0.35)`}}>
                {i + 1}
              </div>
              <div style={{width: 90, height: 10, borderRadius: 5, background: C.cardBorder}} />
            </div>
          );
        })}
      </div>
    </Card>
  );
};

const Described: React.FC<T> = ({tl}) => {
  const {at, end} = useScene(tl);
  const u = UI.described;
  const ids: SceneId[] = ['observer', 'friends', 'letgo'];
  return (
    <>
      <Pill text={u.pill} x={960} y={150} inF={at('observer', u.pillIn)} outF={end('letgo')} color={C.grey} size={26} />
      <Card title={u.card} x={u.box.x} y={u.box.y} w={u.box.w} h={u.box.h} inF={at('observer', u.cardIn - 0.2)} outF={end('letgo')}>
        {u.rows.map((row, i) => (
          <CheckRow key={row} text={row} inF={at(ids[i], u.rowIn)} />
        ))}
      </Card>
    </>
  );
};

const Friends: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {at, end} = useScene(tl);
  const u = UI.friends;
  const outF = end('friends');
  return (
    <>
      {u.ghostsX.map((x, i) => {
        const inF = at('friends', u.heartsIn[i]);
        if (frame < inF || frame >= outF) return null;
        const s = spring({frame: frame - inF, fps, config: {damping: 10, stiffness: 200}});
        const fade = interpolate(frame, [outF - 8, outF], [1, 0], clamp);
        const bob = 8 * Math.sin(((frame - inF) / fps) * Math.PI * 1.6 + i);
        return (
          <Positioned key={i} x={x} y={325 + bob - 20 * s} style={{opacity: s * fade, transform: `translate(-50%, -50%) scale(${s})`}}>
            <Heart size={54} fill={C.teal} />
          </Positioned>
        );
      })}
    </>
  );
};

const NotClose: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {at, end} = useScene(tl);
  const u = UI.notclose;
  const inF = at('notclose', u.lockIn);
  const outF = end('notclose');
  const op = useLife(inF, outF, 8);
  if (frame < inF || frame >= outF) return null;
  const sh0 = at('notclose', u.shakeStart);
  const sh1 = sh0 + Math.round(u.shakeSeconds * FPS);
  const shaking = frame >= sh0 && frame < sh1;
  const k = shaking ? 1 - (frame - sh0) / (sh1 - sh0) : 0;
  const rot = shaking ? 9 * k * Math.sin((frame - sh0) * 1.9) : 0;
  const dx = shaking ? 7 * k * Math.sin((frame - sh0) * 2.7) : 0;
  const pulse = interpolate(frame, [at('notclose', u.pulseAt), at('notclose', u.pulseAt) + 10, at('notclose', u.pulseAt) + 24], [0, 1, 0], clamp);
  return (
    <>
      <Positioned x={960 + dx} y={175} style={{opacity: op, transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${1 + 0.06 * pulse})`}}>
        <Padlock size={130} glow={0.4 + pulse} />
      </Positioned>
      <Pill text={u.pill} x={u.pillX} y={u.pillY} inF={at('notclose', u.pillIn)} outF={outF} />
    </>
  );
};

const Strong: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {at, end} = useScene(tl);
  const u = UI.strong;
  const v = interpolate(frame, [at('strong', u.fillStart), at('strong', u.fillEnd)], [0, 1], {...clamp, easing: (t) => 1 - Math.pow(1 - t, 2)});
  return (
    <Card title={u.card} x={1120} y={330} w={620} h={230} inF={at('strong', u.cardIn)} outF={end('strong')}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26, marginTop: 30}}>
        <Bar value={v} color={C.teal} width={380} />
        <BigNumber text={`${Math.round(v * 100)}%`} color={C.white} />
      </div>
    </Card>
  );
};

const Nobody: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {at, end} = useScene(tl);
  const u = UI.nobody;
  const recF = at('nobody', u.receivedIn);
  const rec = frame < recF ? 0 : spring({frame: frame - recF, fps, config: {damping: 12, stiffness: 180}});
  return (
    <Card title={u.card} x={1080} y={290} w={560} h={330} inF={at('nobody', u.cardIn)} outF={end('nobody')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 30, marginTop: 16}}>
        <div style={{alignSelf: 'flex-start', padding: '20px 32px', borderRadius: '28px 28px 28px 8px', background: 'rgba(130,140,175,0.18)', border: `2px solid ${C.grey}`, fontFamily: FONT, fontWeight: 600, fontSize: 40, color: C.grey}}>
          {u.bubble}
        </div>
        <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 46, color: C.red, opacity: rec, transform: `translateY(${(1 - rec) * 14}px)`}}>
          {u.received}
        </div>
      </div>
    </Card>
  );
};

const Trust: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {at, end} = useScene(tl);
  const u = UI.trust;
  const v = interpolate(frame, [at('trust', u.dropStart), at('trust', u.dropEnd)], [100, 0], {...clamp, easing: (t) => t * t});
  const color = v < u.redBelow ? C.red : C.teal;
  return (
    <Card title={u.card} x={1120} y={320} w={600} h={250} inF={at('trust', u.cardIn)} outF={end('trust')}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26, marginTop: 34}}>
        <Bar value={v / 100} color={color} width={360} />
        <BigNumber text={`${Math.round(v)}%`} color={color} />
      </div>
    </Card>
  );
};

const Silent: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {at, end} = useScene(tl);
  const u = UI.silent;
  const inF = at('silent', u.dotsIn);
  const outF = at('silent', u.dotsOut) + 15;
  const op = Math.min(interpolate(frame, [inF, inF + 6], [0, 1], clamp), interpolate(frame, [at('silent', u.dotsOut), outF], [1, 0], clamp));
  const drift = interpolate(frame, [at('silent', u.dotsOut), outF], [0, -30], clamp);
  return (
    <>
      {frame >= inF && frame < outF && (
        <Positioned x={1010} y={320 + drift} style={{opacity: op}}>
          <div style={{position: 'relative', padding: '18px 30px', borderRadius: 30, background: C.card, border: `3px solid ${C.cardBorder}`, display: 'flex', gap: 12}}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{width: 16, height: 16, borderRadius: 8, background: C.white, opacity: 0.35 + 0.65 * Math.max(0, Math.sin(((frame - inF) / fps) * Math.PI * 2.5 - i * 0.9))}} />
            ))}
            <div style={{position: 'absolute', left: 18, bottom: -14, width: 22, height: 22, background: '#101326', borderLeft: `3px solid ${C.cardBorder}`, borderBottom: `3px solid ${C.cardBorder}`, transform: 'rotate(-45deg)'}} />
          </div>
        </Positioned>
      )}
      <Pill text={u.pill} x={1360} y={520} inF={at('silent', u.pillIn)} outF={end('silent')} color={C.grey} />
    </>
  );
};

const Reveal: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {at, end} = useScene(tl);
  const u = UI.reveal;
  const inF = at('reveal', u.lockIn);
  const outF = end('reveal');
  const openF = outF - Math.round(u.openBeforeEnd * FPS);
  const op = useLife(inF, outF + 1, 8);
  if (frame < inF || frame >= outF) return null;
  const open = frame < openF ? 0 : spring({frame: frame - openF, fps, config: {damping: 10, stiffness: 160}});
  const grow = frame < openF ? 0 : spring({frame: frame - openF, fps, config: {damping: 12, stiffness: 120}});
  const breathe = 1 + 0.025 * Math.sin(((frame - inF) / fps) * Math.PI * 2.2);
  // the padlock jumps toward the camera: bigger and a little lower/right, then opens
  const lx = interpolate(grow, [0, 1], [u.lockX, u.openX]);
  const ly = interpolate(grow, [0, 1], [u.lockY, u.openY]);
  const scale = interpolate(grow, [0, 1], [1, u.openScale]) * breathe;
  const since = frame - openF;
  const flash = since < 0 ? 0 : interpolate(since, [0, 2, 14], [0, 0.85, 0], clamp);
  return (
    <>
      {/* bright teal flash */}
      {flash > 0 && (
        <div style={{position: 'absolute', left: -400, top: -400, width: 2720, height: 1880, background: `radial-gradient(circle at ${lx + 400}px ${ly + 400}px, rgba(200,255,248,0.95) 0%, rgba(61,214,196,0.7) 18%, rgba(61,214,196,0.15) 45%, rgba(61,214,196,0) 70%)`, opacity: flash}} />
      )}
      {since >= 0 && (
        <Positioned x={lx} y={ly} style={{width: 700, height: 700, borderRadius: '50%', background: `radial-gradient(circle, rgba(61,214,196,0.8) 0%, rgba(61,214,196,0.25) 35%, rgba(61,214,196,0) 65%)`, opacity: interpolate(since, [0, 20], [1, 0.45], clamp), transform: `translate(-50%, -50%) scale(${0.3 + grow * 1.1})`}} />
      )}
      {/* burst of particles out of the lock */}
      {since >= 0 &&
        new Array(u.burst).fill(0).map((_, i) => {
          const ang = (i / u.burst) * Math.PI * 2 + random(`ba${i}`) * 0.4;
          const speed = 260 + random(`bs${i}`) * 420; // px per second
          const tt = since / fps;
          const dist = speed * tt * (1 - Math.min(0.6, tt * 0.5));
          const size = 4 + random(`bz${i}`) * 6;
          const color = i % 4 === 0 ? '#FFFFFF' : i % 4 === 1 ? '#7FF0E2' : i % 4 === 2 ? C.teal : '#FF7A59';
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: lx + Math.cos(ang) * dist - size / 2,
                top: ly + Math.sin(ang) * dist - size / 2,
                width: size,
                height: size,
                borderRadius: '50%',
                background: color,
                boxShadow: `0 0 ${size * 2}px ${color}, 0 0 ${size * 4}px ${color}`,
                opacity: interpolate(since, [0, 4, 20], [0, 1, 0], clamp),
              }}
            />
          );
        })}
      <Positioned x={lx} y={ly} style={{opacity: op, transform: `translate(-50%, -50%) scale(${scale})`}}>
        <Padlock size={110} open={open} glow={0.5 + open} />
      </Positioned>
    </>
  );
};

const Lonely: React.FC<T> = ({tl}) => {
  const {at, end} = useScene(tl);
  const u = UI.lonely;
  return <Pill text={u.pill} x={960} y={215} inF={at('lonely', u.pillIn)} outF={end('lonely')} color={C.grey} />;
};

const Comment: React.FC<T> = ({tl}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {at, end} = useScene(tl);
  const u = UI.comment;
  const inF = at('comment', u.heartIn);
  if (frame < inF) return null;
  const s = spring({frame: frame - inF, fps, config: {damping: 9, stiffness: 160}});
  const tt = (frame - inF) / fps;
  const bob = 10 * Math.sin(tt * Math.PI * 1.2);
  const glowPulse = 0.5 + 0.5 * Math.sin(tt * Math.PI * 1.6);
  return (
    <>
      {/* small hearts floating up around the big heart */}
      {new Array(u.floatingHearts).fill(0).map((_, i) => {
        const cycle = 2.2 + random(`fh-c${i}`) * 1.2;
        const p = ((tt + random(`fh-o${i}`) * cycle) % cycle) / cycle;
        const x0 = 960 + (random(`fh-x${i}`) - 0.5) * 360;
        const size = 18 + random(`fh-s${i}`) * 16;
        const color = i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? C.teal : '#FF8FA8';
        return (
          <Positioned
            key={i}
            x={x0 + 14 * Math.sin(p * Math.PI * 2 + i)}
            y={u.heartY + 120 - p * 240}
            style={{opacity: s * Math.sin(p * Math.PI) * 0.9, filter: `drop-shadow(0 0 6px ${color})`}}
          >
            <Heart size={size} fill={color} />
          </Positioned>
        );
      })}
      <Positioned
        x={960}
        y={u.heartY + bob}
        style={{
          opacity: s,
          transform: `translate(-50%, -50%) scale(${s})`,
          filter: `drop-shadow(0 0 ${14 + 10 * glowPulse}px rgba(255,255,255,0.75)) drop-shadow(0 0 ${40 + 20 * glowPulse}px rgba(255,255,255,0.35))`,
        }}
      >
        <Heart size={u.heartSize} fill="#05060D" stroke={C.white} strokeWidth={5} />
      </Positioned>
      <Pill text={u.pill} x={u.pillX} y={u.pillY} inF={at('comment', u.pillIn)} outF={end('comment') + 1} />
    </>
  );
};

