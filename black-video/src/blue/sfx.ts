/** Sound effects of the Blue video (same system as src/sfx.ts: volumes before SFX_GAIN_DB). */
import {BLUE_UI as U} from '../blueScript';
import {MIN_GAP_FRAMES, SfxEvent, SfxName, VOL} from '../sfx';
import {BlueMarks} from './marks';
import {BlueTimeline} from './timeline';

/** label starting with card/pill = Nori reacts (hop + head turn toward x) */
export type BlueSfx = SfxEvent & {x?: number};

export const buildBlueSfx = (tl: BlueTimeline, m: BlueMarks): BlueSfx[] => {
  const ev: BlueSfx[] = [];
  const add = (frame: number, name: SfxName, volume: number, label: string, x?: number) => ev.push({frame, name, volume, label, x});
  // 1
  U.deep.swatches.forEach((_, i) => add(m.fanOpen + Math.round(((m.fanOpenEnd - m.fanOpen) * i) / U.deep.swatches.length), 'tick', VOL.fanCard, 'fan card'));
  add(m.pick, 'sparkle', VOL.blackRise, 'blue card rises');
  add(m.badge, 'pop', VOL.badge, 'heart badge');
  add(m.dropIn, 'sparkle', 0.35, 'blue drop');
  add(m.deepPill, 'pop', VOL.pillPop, 'pill DEEPEST', 700);
  // 2
  m.ghostsArrive.forEach((f, i) => add(f, 'pop', 0.2, 'bubble ...', U.listener.ghostsTo[i]));
  add(m.bigBubble + 2, 'pop', 0.35, 'big empty chat');
  add(m.typingStops, 'tick', 0.3, 'typing stops');
  add(m.askedPill, 'pop', VOL.pillPop, 'pill 0 ASKED');
  // 3
  add(m.calmCard, 'pop', VOL.cardPop, 'card DESCRIBED AS', 1450);
  m.rows.forEach((f, i) => add(f + 12, 'tick', VOL.check, `check ${U.calm.rows[i].text}`));
  // 4
  add(m.dramaIn + 6, 'glitch', 0.25, 'argument');
  add(m.dramaPill, 'pop', VOL.pillPop, 'pill NO DRAMA', 620);
  // 5
  add(m.ringIn, 'sparkle', 0.3, 'ring');
  add(m.fewPill, 'pop', VOL.pillPop, 'pill FEW BUT REAL', 470);
  // 6
  add(m.softPill, 'pop', VOL.pillPop, 'pill SOFT SIDE', 420);
  m.panels.forEach((f, i) => add(f, 'pop', 0.35, `panel ${i + 1}`));
  add(m.rainIn, 'rain', 0.5, 'rain');
  // 7
  add(m.heal, 'sparkle', 0.4, 'heart heals');
  add(m.protPill, 'pop', VOL.pillPop, 'pill PROTECTIVE', 480);
  // 8
  add(m.loyalCard, 'pop', VOL.cardPop, 'card LOYALTY');
  add(m.storm, 'whoosh', 0.3, 'wind');
  // 9
  add(m.thinkPill, 'pop', VOL.pillPop, 'pill THINK');
  add(m.speakPill, 'pop', VOL.pillPop, 'pill SPEAK');
  add(m.listen + 4, 'tick', 0.3, 'people turn');
  add(m.listenPill, 'pop', VOL.pillPop, 'pill PEOPLE LISTEN', 960);
  // 10
  add(m.deeperPill, 'pop', VOL.pillPop, 'pill THE DEEPER SIDE');
  // 11
  add(m.hiddenPill, 'pop', VOL.pillPop, 'pill HIDDEN EMOTIONS', 620);
  add(m.chestClose, 'click', 0.5, 'chest closes');
  add(m.silenceCard, 'pop', VOL.cardPop, 'card SILENCE');
  // 12
  add(m.crack, 'crack', 0.55, 'heart cracks');
  add(m.gonePill, 'pop', VOL.pillPop, 'pill GONE QUIETLY', 470);
  // 13
  add(m.finalHeart, 'ding', VOL.finalHeart, 'final heart');
  add(m.commentPill, 'pop', VOL.pillPop, 'pill COMMENT', 1240);
  // blur cuts: whoosh; hard cuts: a very soft swoosh
  tl.shots.slice(1).forEach((sh) => add(Math.max(0, sh.from - (sh.cut === 'blur' ? 3 : 1)), sh.cut === 'blur' ? 'whoosh' : 'swoosh_soft', sh.cut === 'blur' ? VOL.cut : 0.15, 'cut'));

  ev.sort((a, b) => a.frame - b.frame);
  for (let i = 1; i < ev.length; i++) {
    if (ev[i].frame < ev[i - 1].frame + MIN_GAP_FRAMES) ev[i].frame = ev[i - 1].frame + MIN_GAP_FRAMES;
  }
  return ev.filter((e) => e.frame < tl.total);
};
