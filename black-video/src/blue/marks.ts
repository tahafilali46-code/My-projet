/** Every on-screen event of the Blue video, in frames (shared by visuals, sounds and Nori's reactions). */
import {BLUE_UI as U} from '../blueScript';
import {FPS} from '../script';
import {BlueTimeline, blueWordFrame} from './timeline';

const sec = (s: number) => Math.round(s * FPS);

export const blueMarks = (tl: BlueTimeline) => {
  const at = (id: string, s = 0) => tl.byId[id].from + sec(s);
  const w = (id: string, word: string, off = 0) => blueWordFrame(tl.byId[id], word) + sec(off);
  const end = (id: string) => tl.byId[id].to;
  const L = U.listener;
  const leave = w('listener', L.leaveWord, 0.1);
  const hug = w('protective', 'anything', 0.35);
  return {
    at, w, end,
    // 1
    fanOpen: at('deep', U.deep.openStart), fanOpenEnd: at('deep', U.deep.openEnd), pick: at('deep', U.deep.pickAt),
    badge: at('deep', U.deep.badgeAt), fanOut: at('deep', U.deep.fanOut), dropIn: at('deep', U.deep.dropIn), deepPill: at('deep', U.deep.pillIn),
    // 2
    ghostsIn: L.walkIn.map((s) => at('listener', s)), ghostsArrive: L.walkIn.map((s) => at('listener', s + L.walkSeconds)),
    leave, leaveEnd: leave + 30, emptyBubble: leave + sec(0.6), askedPill: w('listener', L.pillWord, 0.2),
    // 3
    calmCard: at('calm', U.calm.cardIn), rows: U.calm.rows.map((r) => w('calm', r.word)),
    // 4
    dramaIn: at('nodrama', U.nodrama.arguingIn), dramaPill: at('nodrama', U.nodrama.pillIn),
    // 5
    ringIn: at('circle', U.circle.ringIn), friendsIn: [at('circle', 0.8), at('circle', 1.1)], outsideIn: at('circle', 0.6),
    fewPill: w('circle', U.circle.pillWord, 0.1),
    // 6
    softPill: at('gentle', U.gentle.pillIn), panels: U.gentle.panels.map((p) => w('gentle', p.word)),
    rainIn: w('gentle', 'rain'), rainOut: w('gentle', 'rain') + sec(U.gentle.rainSeconds),
    // 7
    protGhost: at('protective', U.protective.sinkIn), hug, heal: hug + 10, protPill: w('protective', U.protective.pillWord, 0.1),
    // 8
    loyalCard: at('loyal', U.loyal.cardIn), storm: at('loyal', U.loyal.stormIn),
    // 9
    depthGhosts: at('depth', 0.4), thinkPill: w('depth', 'think'), speakPill: w('depth', 'speak'), listen: w('depth', U.depth.listenWord),
    listenPill: w('depth', U.depth.listenWord, 0.4),
    // 10
    deeperPill: at('deeper', 0.15),
    // 11
    hiddenPill: at('hidden', U.hidden.pillIn), chestIn: w('hidden', U.hidden.chestWord, -0.6), chestClose: w('hidden', U.hidden.chestWord, 0.1),
    silentBubble: w('hidden', U.hidden.bubbleWord), silenceCard: w('hidden', U.hidden.cardWord),
    // 12
    dHeart: at('drift', 0.2), crack: w('drift', U.drift.crackWord, 0.15), gonePill: w('drift', U.drift.pillWord, 0.2),
    // 13
    finalHeart: at('comment', U.comment.heartIn), commentPill: at('comment', U.comment.pillIn),
  };
};
export type BlueMarks = ReturnType<typeof blueMarks>;
