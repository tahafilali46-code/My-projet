/** What appears in each scene of the Blue video. Texts/timings: BLUE_UI in blueScript.ts. */
import React from 'react';
import {interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {BLUE, BLUE_UI as U, LIGHT_BLUE} from '../blueScript';
import {C, FONT} from '../theme';
import {Bar, BigNumber, Card, CheckRow, Ghost, Heart, Pill} from '../components/ui';
import {NoriState, handScreen} from '../rig/noriRig';
import {At, Bubble, BreakingHeart, Chest, ColorFan, CrackedHeart, Drop, FloorRing, Icon, NumberedPill, Panel, RainOverlay, usePop} from './props';
import {BlueMarks} from './marks';
import {BlueTimeline, noriX} from './timeline';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
type P = {tl: BlueTimeline; m: BlueMarks; files: string[]; nori: (f: number) => NoriState};

// ======================= behind Nori =======================

export const BlueBehind: React.FC<P> = ({tl, m, files}) => {
  const frame = useCurrentFrame();
  const nx = noriX(tl, frame);
  const L = U.listener;
  return (
    <>
      {/* 1: colour fan */}
      <ColorFan swatches={U.deep.swatches} pivotX={U.deep.pivotX} pivotY={U.deep.pivotY} openF={m.fanOpen} openEndF={m.fanOpenEnd}
        pickF={m.pick} badgeF={m.badge} outF={m.fanOut} />

      {/* 2: three people come to talk, then leave */}
      {L.ghostsFrom.map((from, i) => {
        const inF = m.ghostsIn[i];
        const arr = m.ghostsArrive[i];
        const x = interpolate(frame, [inF, arr, m.leave, m.leaveEnd], [from, L.ghostsTo[i], L.ghostsTo[i], from], clamp);
        const moving = (frame >= inF && frame < arr) || (frame >= m.leave && frame < m.leaveEnd);
        return (
          <Ghost key={`l${i}`} x={x} inF={inF} outF={m.leaveEnd} files={files} seed={i} hop={moving} mirror={from < 960}
            alpha={interpolate(frame, [m.leave + 10, m.leaveEnd], [1, 0], clamp)} />
        );
      })}

      {/* 4: two people arguing */}
      {U.nodrama.ghostsX.map((x, i) => (
        <Ghost key={`a${i}`} x={x + 6 * Math.sin(frame / 3 + i * 2)} inF={m.dramaIn} outF={m.end('nodrama')} files={files} seed={10 + i} mirror={i === 1} avoidX={nx} />
      ))}

      {/* 5: small real circle */}
      <FloorRing x={960} y={884} rx={440} ry={70} inF={m.ringIn} outF={m.end('circle')} />
      {U.circle.outsideX.map((x, i) => (
        <Ghost key={`o${i}`} x={x} inF={m.outsideIn} outF={m.end('circle')} files={files} seed={20 + i} alpha={0.4} avoidX={nx} />
      ))}
      {U.circle.friendsX.map((x, i) => (
        <Ghost key={`f${i}`} x={x} inF={m.friendsIn[i]} outF={m.end('circle')} files={files} seed={30 + i} scale={0.6} avoidX={nx} />
      ))}

      {/* 7-8: the one who is hurting (hugged, so no distance rule) */}
      <Ghost x={U.protective.ghostX} inF={m.protGhost} outF={m.end('loyal')} files={files} seed={40}
        sink={frame < m.hug ? 40 * spring({frame: frame - m.protGhost, fps: 30, config: {damping: 16, stiffness: 90}}) : 40 * (1 - spring({frame: frame - m.hug, fps: 30, config: {damping: 14, stiffness: 120}}))} />

      {/* 9: people around turn toward him */}
      {U.depth.ghostsX.map((x, i) => (
        <Ghost key={`d${i}`} x={x} inF={m.depthGhosts + i * 4} outF={m.end('depth')} files={files} seed={50 + i}
          mirror={frame < m.listen + i * 3 ? x > 960 : x < 960} avoidX={nx} />
      ))}
    </>
  );
};

// ======================= in front of Nori =======================

export const BlueFront: React.FC<P> = (p) => (
  <>
    <S1 {...p} />
    <S2 {...p} />
    <S3 {...p} />
    <S4 {...p} />
    <S5 {...p} />
    <S6 {...p} />
    <S7 {...p} />
    <S8 {...p} />
    <S9 {...p} />
    <S10 {...p} />
    <S11 {...p} />
    <S12 {...p} />
    <S13 {...p} />
  </>
);

const S1: React.FC<P> = ({m, nori}) => {
  const frame = useCurrentFrame();
  const d = usePop(m.dropIn, m.end('deep'), 160);
  if (!d.on) return null;
  const hand = handScreen(nori(frame), 'left');
  const bob = 6 * Math.sin((frame / 30) * Math.PI * 1.3);
  return (
    <>
      <At x={hand.x + 4} y={hand.y - 80 + bob} style={{opacity: d.op, transform: `translate(-50%, -50%) scale(${d.s})`}}>
        <Drop size={64} glow={1 + 0.3 * Math.sin(frame / 8)} />
      </At>
      <Pill text={U.deep.pill} x={hand.x - 200} y={hand.y - 150} inF={m.deepPill} outF={m.end('deep')} color={BLUE} />
    </>
  );
};

const S2: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const L = U.listener;
  const empty = usePop(m.emptyBubble, m.emptyBubble + 50, 180);
  return (
    <>
      {L.ghostsTo.map((x, i) => {
        if (frame < m.ghostsArrive[i] || frame >= m.leave + 6) return null;
        const s = spring({frame: frame - m.ghostsArrive[i], fps: 30, config: {damping: 10, stiffness: 200}});
        return (
          <At key={i} x={x} y={318} style={{transform: `translate(-50%, -50%) scale(${s})`}}>
            <Bubble text="..." size={30} />
          </At>
        );
      })}
      {empty.on && (
        <At x={960} y={215} style={{opacity: empty.op * interpolate(frame, [m.emptyBubble + 30, m.emptyBubble + 50], [1, 0], clamp), transform: `translate(-50%, -50%) scale(${empty.s})`}}>
          <Bubble text={L.emptyBubble} color={C.grey} size={34} italic />
        </At>
      )}
      <Pill text={L.pill} x={1420} y={250} inF={m.askedPill} outF={m.end('listener')} color={C.grey} />
    </>
  );
};

const S3: React.FC<P> = ({m}) => {
  const icons = ['wave', 'shield', 'anchor'] as const;
  return (
    <Card title={U.calm.card} x={330} y={300} w={560} h={320} inF={m.calmCard} outF={m.end('calm')}>
      {U.calm.rows.map((r, i) => (
        <CheckRow key={r.text} text={r.text} inF={m.rows[i]} icon={<Icon kind={icons[i]} size={38} color={LIGHT_BLUE} />} />
      ))}
    </Card>
  );
};

const S4: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  if (frame < m.dramaIn || frame >= m.end('nodrama')) return <Pill text={U.nodrama.pill} x={460} y={320} inF={m.dramaPill} outF={m.end('nodrama')} color={C.red} />;
  const flick = (k: number) => (random(`fl${k}-${Math.floor(frame / 3)}`) > 0.35 ? 1 : 0.15);
  const [g0, g1] = U.nodrama.ghostsX;
  return (
    <>
      {[[g0, '!!'], [g1, '?!']].map(([x, txt], i) => (
        <At key={i} x={x as number} y={315} style={{transform: `translate(-50%, -50%) scale(${1 + 0.12 * Math.abs(Math.sin(frame / 4 + i * 1.6))})`}}>
          <Bubble text={txt as string} color={C.red} size={34} />
        </At>
      ))}
      {[[(g0 + g1) / 2, 300], [g0 - 90, 430], [g1 + 100, 410]].map(([x, y], k) => (
        <At key={`b${k}`} x={x} y={y} style={{opacity: flick(k)}}>
          <Icon kind="bolt" size={46} color={C.gold} />
        </At>
      ))}
      <Pill text={U.nodrama.pill} x={460} y={320} inF={m.dramaPill} outF={m.end('nodrama')} color={C.red} />
    </>
  );
};

const S5: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  return (
    <>
      {U.circle.friendsX.map((x, i) => {
        const p = frame >= m.friendsIn[i] + 8 && frame < m.end('circle');
        if (!p) return null;
        const s = spring({frame: frame - m.friendsIn[i] - 8, fps: 30, config: {damping: 10, stiffness: 200}});
        const bob = 6 * Math.sin(frame / 10 + i);
        return (
          <At key={i} x={x} y={480 + bob} style={{transform: `translate(-50%, -50%) scale(${s})`, filter: `drop-shadow(0 0 10px ${BLUE})`}}>
            <Heart size={44} fill={BLUE} />
          </At>
        );
      })}
      <Pill text={U.circle.pill} x={470} y={300} inF={m.fewPill} outF={m.end('circle')} color={BLUE} />
    </>
  );
};

const S6: React.FC<P> = ({m}) => {
  const xs = [600, 960, 1320];
  return (
    <>
      <Pill text={U.gentle.pill} x={420} y={520} inF={m.softPill} outF={m.end('gentle')} color={LIGHT_BLUE} />
      {U.gentle.panels.map((pn, i) => (
        <PanelPop key={pn.kind} kind={pn.kind as 'sea' | 'rain' | 'night'} x={xs[i]} y={150} inF={m.panels[i]} outF={m.end('gentle')} />
      ))}
      <RainOverlay inF={m.rainIn} outF={m.rainOut} />
    </>
  );
};

const PanelPop: React.FC<{kind: 'sea' | 'rain' | 'night'; x: number; y: number; inF: number; outF: number}> = ({kind, x, y, inF, outF}) => {
  const p = usePop(inF, outF, 180);
  if (!p.on) return null;
  return (
    <At x={x} y={y} style={{opacity: p.op, transform: `translate(-50%, -50%) translateY(${(1 - p.s) * 30}px) scale(${0.7 + 0.3 * p.s})`}}>
      <Panel kind={kind} />
    </At>
  );
};

const S7: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  if (frame < m.protGhost + 10 || frame >= m.end('protective')) return <Pill text={U.protective.pill} x={480} y={330} inF={m.protPill} outF={m.end('protective')} color={BLUE} />;
  const heal = spring({frame: frame - m.heal, fps: 30, config: {damping: 14, stiffness: 90}});
  const s = spring({frame: frame - m.protGhost - 10, fps: 30, config: {damping: 10, stiffness: 180}});
  return (
    <>
      <At x={U.protective.ghostX} y={300 + 4 * Math.sin(frame / 9)} style={{transform: `translate(-50%, -50%) scale(${s * (1 + 0.1 * heal)})`}}>
        <CrackedHeart size={70} crack={1 - heal} glow={heal} />
      </At>
      <Pill text={U.protective.pill} x={480} y={330} inF={m.protPill} outF={m.end('protective')} color={BLUE} />
    </>
  );
};

const S8: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const u = U.loyal;
  const v = interpolate(frame, [m.at('loyal', u.fillStart), m.at('loyal', u.fillEnd)], [0, 1], {...clamp, easing: (t) => 1 - Math.pow(1 - t, 2)});
  const storm = frame >= m.storm && frame < m.end('loyal');
  const flick = (k: number) => (random(`st${k}-${Math.floor(frame / 3)}`) > 0.4 ? 1 : 0.1);
  const sop = interpolate(frame, [m.storm, m.storm + 10, m.end('loyal') - 8, m.end('loyal')], [0, 1, 1, 0], clamp);
  return (
    <>
      <Card title={u.card} x={170} y={330} w={560} h={230} inF={m.loyalCard} outF={m.end('loyal')}>
        <div style={{display: 'flex', alignItems: 'center', gap: 24, marginTop: 34}}>
          <Bar value={v} color={BLUE} width={350} />
          <BigNumber text={`${Math.round(v * 100)}%`} color={C.white} />
        </div>
      </Card>
      {storm && (
        <div style={{position: 'absolute', inset: 0, opacity: sop}}>
          {[[860, 330], [1480, 250], [1620, 520], [830, 610]].map(([x, y], k) => (
            <At key={k} x={x} y={y} style={{opacity: flick(k)}}>
              <Icon kind="bolt" size={52} color={C.gold} />
            </At>
          ))}
          <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
            {new Array(12).fill(0).map((_, i) => {
              const y = 250 + random(`wy${i}`) * 520;
              const len = 120 + random(`wl${i}`) * 160;
              const x = 780 + (((frame - m.storm) * (18 + random(`ws${i}`) * 14) + random(`wx${i}`) * 1100) % 1100);
              return <line key={i} x1={x} y1={y} x2={x + len} y2={y} stroke={LIGHT_BLUE} strokeWidth={3} strokeLinecap="round" opacity={0.35} />;
            })}
          </svg>
        </div>
      )}
    </>
  );
};

const S9: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const arrow = interpolate(frame, [m.speakPill - 6, m.speakPill + 6], [0, 1], clamp);
  return (
    <>
      <NumberedPill n={1} text={U.depth.think} x={740} y={140} inF={m.thinkPill} outF={m.end('depth')} />
      {frame < m.end('depth') && arrow > 0 && (
        <svg width={1920} height={1080} style={{position: 'absolute', inset: 0, opacity: arrow * interpolate(frame, [m.end('depth') - 8, m.end('depth')], [1, 0], clamp)}}>
          <path d={`M 900 140 L ${900 + 70 * arrow} 140`} stroke={C.teal} strokeWidth={5} strokeLinecap="round" />
          {arrow > 0.9 && <path d="M 958 128 L 972 140 L 958 152" fill="none" stroke={C.teal} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
      )}
      <NumberedPill n={2} text={U.depth.speak} x={1150} y={140} inF={m.speakPill} outF={m.end('depth')} />
      {U.depth.ghostsX.map((x, i) => {
        const f0 = m.listen + i * 3 + 4;
        if (frame < f0 || frame >= m.end('depth')) return null;
        const s = spring({frame: frame - f0, fps: 30, config: {damping: 8, stiffness: 220}});
        return (
          <At key={i} x={x} y={330} style={{transform: `translate(-50%, -50%) scale(${s})`, fontFamily: FONT, fontWeight: 900, fontSize: 64, color: C.gold, textShadow: '0 0 14px rgba(255,209,102,0.7)'}}>
            !
          </At>
        );
      })}
      <Pill text={U.depth.pill} x={960} y={232} inF={m.listenPill} outF={m.end('depth')} />
    </>
  );
};

const S10: React.FC<P> = ({m}) => <Pill text={U.deeper.pill} x={960} y={200} inF={m.deeperPill} outF={m.end('deeper') + 4} color={BLUE} size={46} />;

const S11: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const chest = usePop(m.chestIn, m.end('hidden'), 160);
  const close = frame < m.chestClose ? 0 : spring({frame: frame - m.chestClose, fps: 30, config: {damping: 12, stiffness: 200}});
  const bub = frame >= m.silentBubble && frame < m.silentBubble + 50;
  const shrink = interpolate(frame, [m.silentBubble + 20, m.silentBubble + 50], [1, 0], clamp);
  const el = (frame - m.silenceCard) / 30;
  const day = el < 0.8 ? U.hidden.days[0] : el < 1.6 ? U.hidden.days[1] : U.hidden.days[2];
  return (
    <>
      <Pill text={U.hidden.pill} x={460} y={260} inF={m.hiddenPill} outF={m.end('hidden')} color={BLUE} />
      {chest.on && (
        <At x={700} y={800} style={{opacity: chest.op, transform: `translate(-50%, -50%) scale(${chest.s})`}}>
          <Chest close={close} />
        </At>
      )}
      {bub && (
        <At x={1120} y={330} style={{transform: `translate(-50%, -50%) scale(${shrink * spring({frame: frame - m.silentBubble, fps: 30, config: {damping: 10, stiffness: 200}})})`}}>
          <Bubble text="..." size={32} tail="left" />
        </At>
      )}
      <Card title={U.hidden.card} x={1180} y={330} w={480} h={220} inF={m.silenceCard} outF={m.end('hidden')}>
        <div style={{display: 'flex', alignItems: 'center', gap: 22, marginTop: 30}}>
          <svg width={70} height={70} viewBox="0 0 100 100">
            <circle cx={50} cy={50} r={40} fill="none" stroke={C.grey} strokeWidth={8} />
            <line x1={50} y1={50} x2={50 + 28 * Math.sin(el * 4)} y2={50 - 28 * Math.cos(el * 4)} stroke={C.teal} strokeWidth={8} strokeLinecap="round" />
          </svg>
          <BigNumber text={day} color={C.white} />
        </div>
      </Card>
    </>
  );
};

const S12: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const h = usePop(m.dHeart, m.crack + 40, 160);
  const split = frame < m.crack ? 0 : spring({frame: frame - m.crack, fps: 30, config: {damping: 16, stiffness: 90}});
  return (
    <>
      {h.on && (
        <At x={960} y={200} style={{opacity: h.op, transform: `translate(-50%, -50%) scale(${h.s})`}}>
          <BreakingHeart size={120} split={split} />
        </At>
      )}
      <Pill text={U.drift.pill} x={470} y={300} inF={m.gonePill} outF={m.end('drift')} color={C.grey} />
    </>
  );
};

const S13: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame < m.finalHeart) return null;
  const s = spring({frame: frame - m.finalHeart, fps, config: {damping: 9, stiffness: 160}});
  const tt = (frame - m.finalHeart) / fps;
  const glow = 0.5 + 0.5 * Math.sin(tt * Math.PI * 1.6);
  return (
    <>
      {new Array(U.comment.floatingHearts).fill(0).map((_, i) => {
        const cycle = 2.2 + random(`bh-c${i}`) * 1.2;
        const p = ((tt + random(`bh-o${i}`) * cycle) % cycle) / cycle;
        const color = i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? BLUE : LIGHT_BLUE;
        return (
          <At key={i} x={960 + (random(`bh-x${i}`) - 0.5) * 380 + 14 * Math.sin(p * Math.PI * 2 + i)} y={265 - p * 250}
            style={{opacity: s * Math.sin(p * Math.PI) * 0.9, filter: `drop-shadow(0 0 6px ${color})`}}>
            <Heart size={18 + random(`bh-s${i}`) * 16} fill={color} />
          </At>
        );
      })}
      <At x={960} y={145 + 10 * Math.sin(tt * Math.PI * 1.2)} style={{opacity: s, transform: `translate(-50%, -50%) scale(${s})`,
        filter: `drop-shadow(0 0 ${14 + 10 * glow}px rgba(156,203,255,0.9)) drop-shadow(0 0 ${40 + 20 * glow}px rgba(79,163,255,0.6))`}}>
        <Heart size={220} fill={BLUE} stroke="#DFF0FF" strokeWidth={4} />
      </At>
      <Pill text={U.comment.pill} x={1240} y={145} inF={m.commentPill} outF={m.end('comment') + 1} color={BLUE} />
    </>
  );
};
