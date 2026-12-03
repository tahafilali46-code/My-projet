/**
 * What appears in each shot of the Blue video (world coordinates; the shot camera zooms them).
 * In "none" shots there is no Nori: props are big and centred. Texts/timings: BLUE_UI in blueScript.ts.
 */
import React from 'react';
import {interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {BLUE, BLUE_UI as U, LIGHT_BLUE} from '../blueScript';
import {C, FONT} from '../theme';
import {Bar, BigNumber, Card, CheckRow, Ghost, Heart, Pill} from '../components/ui';
import {NoriState, handScreen} from '../rig/noriRig';
import {At, BreakingHeart, Bubble, Chest, ColorFan, CrackedHeart, Drop, FloorRing, Icon, NumberedPill, Panel, RainOverlay, usePop} from './props';
import {BlueMarks} from './marks';
import {BlueTimeline, noriVisible, noriX} from './timeline';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
type P = {tl: BlueTimeline; m: BlueMarks; files: string[]; nori: (f: number) => NoriState};

// ======================= behind Nori =======================

export const BlueBehind: React.FC<P> = ({tl, m, files}) => {
  const frame = useCurrentFrame();
  const nx = noriX(tl, frame);
  const L = U.listener;
  const prot = U.protective;
  return (
    <>
      {/* floor line only when Nori is on screen */}
      {noriVisible(tl, frame) && <div style={{position: 'absolute', left: -600, top: 887, width: 3120, height: 2, background: '#1B2140'}} />}

      {/* 1 RIGHT: colour fan on the left (until the cut to the close shot) */}
      <ColorFan swatches={U.deep.swatches} pivotX={U.deep.pivotX} pivotY={U.deep.pivotY} openF={m.fanOpen} openEndF={m.fanOpenEnd}
        pickF={m.pick} badgeF={m.badge} outF={m.fanOut} />

      {/* 2 WIDE: three people come to talk */}
      {L.ghostsFrom.map((from, i) => {
        const inF = m.ghostsIn[i];
        const arr = m.ghostsArrive[i];
        const x = interpolate(frame, [inF, arr], [from, L.ghostsTo[i]], clamp);
        return <Ghost key={`l${i}`} x={x} inF={inF} outF={m.bigBubble} files={files} seed={i} hop={frame >= inF && frame < arr} mirror={from < 960} />;
      })}

      {/* 4 NO NORI: two big people arguing */}
      {U.nodrama.ghostsX.map((x, i) => (
        <Ghost key={`a${i}`} x={x + 8 * Math.sin(frame / 3 + i * 2)} inF={m.dramaIn} outF={m.dramaOut} files={files} seed={10 + i} mirror={i === 1} scale={1.15} />
      ))}

      {/* 5 WIDE: small real circle */}
      <FloorRing x={960} y={884} rx={440} ry={70} inF={m.ringIn} outF={m.end('circle')} />
      {U.circle.outsideX.map((x, i) => (
        <Ghost key={`o${i}`} x={x} inF={m.outsideIn} outF={m.end('circle')} files={files} seed={20 + i} alpha={0.35} avoidX={nx} />
      ))}
      {U.circle.friendsX.map((x, i) => (
        <Ghost key={`f${i}`} x={x} inF={m.friendsIn[i]} outF={m.end('circle')} files={files} seed={30 + i} scale={0.6} avoidX={nx} />
      ))}

      {/* 7-8: the one who is hurting: beside Nori in the LEFT shot, then hugged */}
      <Ghost x={frame < m.hugCut ? prot.ghostX : prot.hugGhostX} inF={m.protGhost} outF={m.loyalCard} files={files} seed={40}
        sink={frame < m.hug ? 40 * spring({frame: frame - m.protGhost, fps: 30, config: {damping: 16, stiffness: 90}}) : 40 * (1 - spring({frame: frame - m.hug, fps: 30, config: {damping: 14, stiffness: 120}}))} />

      {/* 9 WIDE: people around turn toward him */}
      {U.depth.ghostsX.map((x, i) => (
        <Ghost key={`d${i}`} x={x} inF={m.depthGhosts} outF={m.end('depth')} files={files} seed={50 + i}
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

/** 1 CLOSE: glowing blue drop floating above his open palm */
const S1: React.FC<P> = ({m, nori}) => {
  const frame = useCurrentFrame();
  const d = usePop(m.dropIn, m.end('deep'), 160);
  if (!d.on) return null;
  const s = nori(frame);
  const hand = handScreen(s, s.flipX < 0 ? 'right' : 'left');
  const bob = 5 * Math.sin((frame / 30) * Math.PI * 1.3);
  return (
    <>
      <At x={hand.x + 2} y={hand.y - 62 + bob} style={{opacity: d.op, transform: `translate(-50%, -50%) scale(${d.s})`}}>
        <Drop size={46} glow={1 + 0.3 * Math.sin(frame / 8)} />
      </At>
      <Pill text={U.deep.pill} x={hand.x - 170} y={hand.y - 120} inF={m.deepPill} outF={m.end('deep')} color={BLUE} size={26} />
    </>
  );
};

/** 2: bubbles over the people (WIDE), then NO NORI: a big empty chat with typing dots that stop */
const S2: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const L = U.listener;
  const big = usePop(m.bigBubble, m.end('listener'), 160);
  const typing = frame < m.typingStops;
  const stopFade = interpolate(frame, [m.typingStops, m.typingStops + 12], [1, 0.15], clamp);
  return (
    <>
      {L.ghostsTo.map((x, i) => {
        if (frame < m.ghostsArrive[i] || frame >= m.bigBubble) return null;
        const s = spring({frame: frame - m.ghostsArrive[i], fps: 30, config: {damping: 10, stiffness: 200}});
        return (
          <At key={i} x={x} y={318} style={{transform: `translate(-50%, -50%) scale(${s})`}}>
            <Bubble text="..." size={30} />
          </At>
        );
      })}
      {big.on && (
        <At x={960} y={430} style={{opacity: big.op, transform: `translate(-50%, -50%) scale(${0.85 + 0.15 * big.s})`}}>
          <div style={{position: 'relative', width: 640, height: 230, borderRadius: 60, background: '#0E1222', border: `4px solid ${C.cardBorder}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 34}}>
            {[0, 1, 2].map((k) => (
              <div key={k} style={{width: 34, height: 34, borderRadius: 17, background: C.grey,
                opacity: typing ? 0.3 + 0.7 * Math.max(0, Math.sin((frame / 30) * Math.PI * 2.6 - k * 0.9)) : stopFade,
                transform: `translateY(${typing ? -10 * Math.max(0, Math.sin((frame / 30) * Math.PI * 2.6 - k * 0.9)) : 0}px)`}} />
            ))}
            <div style={{position: 'absolute', left: 70, bottom: -26, width: 46, height: 46, background: '#0E1222',
              borderLeft: `4px solid ${C.cardBorder}`, borderBottom: `4px solid ${C.cardBorder}`, transform: 'rotate(-45deg)'}} />
          </div>
        </At>
      )}
      <Pill text={L.pill} x={960} y={690} inF={m.askedPill} outF={m.end('listener')} color={C.grey} size={44} />
    </>
  );
};

/** 3 LEFT: card on the right, rows with the words */
const S3: React.FC<P> = ({m}) => {
  const icons = ['wave', 'shield', 'anchor'] as const;
  return (
    <Card title={U.calm.card} x={1170} y={300} w={560} h={320} inF={m.calmCard} outF={m.end('calm')}>
      {U.calm.rows.map((r, i) => (
        <CheckRow key={r.text} text={r.text} inF={m.rows[i]} icon={<Icon kind={icons[i]} size={38} color={LIGHT_BLUE} />} />
      ))}
    </Card>
  );
};

/** 4 NO NORI: big argument; then CLOSE on Nori with the pill */
const S4: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const [g0, g1] = U.nodrama.ghostsX;
  const live = frame >= m.dramaIn && frame < m.dramaOut;
  const flick = (k: number) => (random(`fl${k}-${Math.floor(frame / 3)}`) > 0.35 ? 1 : 0.15);
  return (
    <>
      {live && [[g0, '!!'], [g1, '?!']].map(([x, txt], i) => (
        <At key={i} x={x as number} y={150} style={{transform: `translate(-50%, -50%) scale(${1.4 + 0.15 * Math.abs(Math.sin(frame / 4 + i * 1.6))})`}}>
          <Bubble text={txt as string} color={C.red} size={40} />
        </At>
      ))}
      {live && [[960, 170], [g0 - 190, 420], [g1 + 190, 380], [960, 520]].map(([x, y], k) => (
        <At key={`b${k}`} x={x} y={y} style={{opacity: flick(k)}}>
          <Icon kind="bolt" size={64} color={C.gold} />
        </At>
      ))}
      <Pill text={U.nodrama.pill} x={620} y={330} inF={m.dramaPill} outF={m.end('nodrama')} color={C.red} size={26} />
    </>
  );
};

/** 5 WIDE: blue hearts over the two friends */
const S5: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  return (
    <>
      {U.circle.friendsX.map((x, i) => {
        if (frame < m.friendsIn[i] + 8 || frame >= m.end('circle')) return null;
        const s = spring({frame: frame - m.friendsIn[i] - 8, fps: 30, config: {damping: 10, stiffness: 200}});
        return (
          <At key={i} x={x} y={480 + 6 * Math.sin(frame / 10 + i)} style={{transform: `translate(-50%, -50%) scale(${s})`}}>
            <Heart size={50} fill={BLUE} />
          </At>
        );
      })}
      <Pill text={U.circle.pill} x={480} y={170} inF={m.fewPill} outF={m.end('circle')} color={BLUE} size={40} />
    </>
  );
};

/** 6 CENTER pill, then NO NORI: big sea / rain / night panels */
const S6: React.FC<P> = ({m}) => {
  const xs = [430, 960, 1490];
  return (
    <>
      <Pill text={U.gentle.pill} x={500} y={420} inF={m.softPill} outF={m.panelsIn} color={LIGHT_BLUE} />
      {U.gentle.panels.map((pn, i) => (
        <PanelPop key={pn.kind} kind={pn.kind as 'sea' | 'rain' | 'night'} x={xs[i]} y={470} inF={m.panels[i]} outF={m.panelsOut} />
      ))}
      <RainOverlay inF={m.rainIn} outF={Math.min(m.rainOut, m.panelsOut)} />
    </>
  );
};

const PanelPop: React.FC<{kind: 'sea' | 'rain' | 'night'; x: number; y: number; inF: number; outF: number}> = ({kind, x, y, inF, outF}) => {
  const p = usePop(inF, outF, 180);
  if (!p.on) return null;
  return (
    <At x={x} y={y} style={{opacity: p.op, transform: `translate(-50%, -50%) translateY(${(1 - p.s) * 40}px) scale(${0.7 + 0.3 * p.s})`}}>
      <Panel kind={kind} w={460} h={300} />
    </At>
  );
};

/** 7: cracked heart over the hurting one; heals when hugged */
const S7: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const prot = U.protective;
  const pill = <Pill text={prot.pill} x={460} y={330} inF={m.protPill} outF={m.end('protective')} color={BLUE} />;
  if (frame < m.protGhost + 10 || frame >= m.end('protective')) return pill;
  const heal = spring({frame: frame - m.heal, fps: 30, config: {damping: 14, stiffness: 90}});
  const s = spring({frame: frame - m.protGhost - 10, fps: 30, config: {damping: 10, stiffness: 180}});
  const gx = frame < m.hugCut ? prot.ghostX : prot.hugGhostX;
  return (
    <>
      <At x={gx} y={300 + 4 * Math.sin(frame / 9)} style={{transform: `translate(-50%, -50%) scale(${s * (1 + 0.1 * heal)})`}}>
        <CrackedHeart size={70} crack={1 - heal} glow={heal} />
      </At>
      {pill}
    </>
  );
};

/** 8 WIDE storm around them; then NO NORI: big LOYALTY card */
const S8: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const u = U.loyal;
  const v = interpolate(frame, [m.loyalCard + 8, m.end('loyal') - 6], [0, 1], {...clamp, easing: (t) => 1 - Math.pow(1 - t, 2)});
  const storm = frame >= m.storm && frame < m.loyalCard;
  const flick = (k: number) => (random(`st${k}-${Math.floor(frame / 3)}`) > 0.4 ? 1 : 0.1);
  return (
    <>
      {storm && (
        <div style={{position: 'absolute', inset: 0, opacity: interpolate(frame, [m.storm, m.storm + 10], [0, 1], clamp)}}>
          {[[640, 300], [1300, 250], [1420, 560], [560, 620]].map(([x, y], k) => (
            <At key={k} x={x} y={y} style={{opacity: flick(k)}}>
              <Icon kind="bolt" size={64} color={C.gold} />
            </At>
          ))}
          <svg width={1920} height={1080} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
            {new Array(14).fill(0).map((_, i) => {
              const y = 220 + random(`wy${i}`) * 560;
              const len = 120 + random(`wl${i}`) * 160;
              const x = 300 + (((frame - m.storm) * (18 + random(`ws${i}`) * 14) + random(`wx${i}`) * 1300) % 1300);
              return <line key={i} x1={x} y1={y} x2={x + len} y2={y} stroke={LIGHT_BLUE} strokeWidth={3} strokeLinecap="round" opacity={0.35} />;
            })}
          </svg>
        </div>
      )}
      <Card title={u.card} x={680} y={425} w={560} h={230} inF={m.loyalCard} outF={m.end('loyal')} scale={1.9}>
        <div style={{display: 'flex', alignItems: 'center', gap: 24, marginTop: 34}}>
          <Bar value={v} color={BLUE} width={350} />
          <BigNumber text={`${Math.round(v * 100)}%`} color={C.white} />
        </div>
      </Card>
    </>
  );
};

/** 9 NO NORI: big THINK -> SPEAK; then WIDE: people turn toward him */
const S9: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const out = m.depthGhosts;
  const arrow = interpolate(frame, [m.speakPill - 6, m.speakPill + 6], [0, 1], clamp);
  return (
    <>
      <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: 'scale(1.6)', transformOrigin: '960px 480px'}}>
        <NumberedPill n={1} text={U.depth.think} x={790} y={480} inF={m.thinkPill} outF={out} />
        {frame < out && arrow > 0 && (
          <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
            <path d={`M 925 480 L ${925 + 60 * arrow} 480`} stroke={C.teal} strokeWidth={5} strokeLinecap="round" />
            {arrow > 0.9 && <path d="M 975 468 L 989 480 L 975 492" fill="none" stroke={C.teal} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
        )}
        <NumberedPill n={2} text={U.depth.speak} x={1135} y={480} inF={m.speakPill} outF={out} />
      </div>
      {U.depth.ghostsX.map((x, i) => {
        const f0 = m.listen + i * 3 + 4;
        if (frame < f0 || frame >= m.end('depth')) return null;
        const s = spring({frame: frame - f0, fps: 30, config: {damping: 8, stiffness: 220}});
        return (
          <At key={i} x={x} y={330} style={{transform: `translate(-50%, -50%) scale(${s})`, fontFamily: FONT, fontWeight: 900, fontSize: 70, color: C.gold}}>
            !
          </At>
        );
      })}
      <Pill text={U.depth.pill} x={960} y={150} inF={m.listenPill} outF={m.end('depth')} size={40} />
    </>
  );
};

/** 10 NO NORI */
const S10: React.FC<P> = ({m}) => <Pill text={U.deeper.pill} x={960} y={500} inF={m.deeperPill} outF={m.end('deeper') + 4} color={BLUE} size={70} />;

/** 11 CLOSE pill; LEFT: chest closes on the right; NO NORI: shrinking "..." + SILENCE card */
const S11: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const chest = usePop(m.chestIn, m.silentBubble, 160);
  const close = frame < m.chestClose ? 0 : spring({frame: frame - m.chestClose, fps: 30, config: {damping: 12, stiffness: 200}});
  const bubOn = frame >= m.silentBubble && frame < m.silentBubble + 45;
  const shrink = interpolate(frame, [m.silentBubble + 15, m.silentBubble + 45], [1, 0], clamp);
  const el = (frame - m.silenceCard) / 30;
  const day = el < 0.8 ? U.hidden.days[0] : el < 1.6 ? U.hidden.days[1] : U.hidden.days[2];
  return (
    <>
      <Pill text={U.hidden.pill} x={620} y={300} inF={m.hiddenPill} outF={m.chestIn} color={BLUE} size={26} />
      {chest.on && (
        <At x={1300} y={740} style={{opacity: chest.op, transform: `translate(-50%, -50%) scale(${1.6 * chest.s})`}}>
          <Chest close={close} />
        </At>
      )}
      {bubOn && (
        <At x={960} y={250} style={{transform: `translate(-50%, -50%) scale(${2 * shrink * spring({frame: frame - m.silentBubble, fps: 30, config: {damping: 10, stiffness: 200}})})`}}>
          <Bubble text="..." size={36} />
        </At>
      )}
      <Card title={U.hidden.card} x={720} y={420} w={480} h={220} inF={m.silenceCard} outF={m.hiddenNoneEnd} scale={1.7}>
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

/** 12 CLOSE: heart above him cracks in two; pill when he drifts away */
const S12: React.FC<P> = ({m}) => {
  const frame = useCurrentFrame();
  const h = usePop(m.dHeart, m.crack + 40, 160);
  const split = frame < m.crack ? 0 : spring({frame: frame - m.crack, fps: 30, config: {damping: 16, stiffness: 90}});
  return (
    <>
      {h.on && (
        <At x={1100} y={300} style={{opacity: h.op, transform: `translate(-50%, -50%) scale(${h.s})`}}>
          <BreakingHeart size={80} split={split} />
        </At>
      )}
      <Pill text={U.drift.pill} x={470} y={250} inF={m.gonePill} outF={m.end('drift')} color={C.grey} size={40} />
    </>
  );
};

/** 13 CENTER: big glowing blue heart with small hearts rising */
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
            style={{opacity: s * Math.sin(p * Math.PI) * 0.9}}>
            <Heart size={18 + random(`bh-s${i}`) * 16} fill={color} />
          </At>
        );
      })}
      <At x={960} y={145 + 10 * Math.sin(tt * Math.PI * 1.2)} style={{opacity: s, transform: `translate(-50%, -50%) scale(${s})`,
        filter: `drop-shadow(0 0 ${12 + 8 * glow}px rgba(79,163,255,0.8))`}}>
        <Heart size={220} fill={BLUE} stroke="#DFF0FF" strokeWidth={4} />
      </At>
      <Pill text={U.comment.pill} x={1240} y={145} inF={m.commentPill} outF={m.end('comment') + 1} color={BLUE} />
    </>
  );
};
