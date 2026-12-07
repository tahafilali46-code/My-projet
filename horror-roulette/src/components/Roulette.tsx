import React from 'react';
import {AbsoluteFill, Freeze, Img, OffthreadVideo, Sequence, staticFile, useVideoConfig} from 'remotion';
import {EpisodeConfig, RegionSpec, Seg, SpinSpec} from '../types';

/**
 * Reusable roulette player. It re-times the ORIGINAL roulette footage (supplied asset, unmodified design)
 * region-by-region: each band (top reel / middle text / bottom reel) is either a sequence of live clips
 * from the source video, or a freeze-frame that can switch to live clips later. Bands are cross-feathered
 * so the composite is seamless.
 */
const src = (ep: EpisodeConfig) => staticFile(ep.roulette.video.replace(/^assets\//, ''));

const LiveClips: React.FC<{ep: EpisodeConfig; segs: Seg[]; offset?: number}> = ({ep, segs, offset = 0}) => {
  const {fps} = useVideoConfig();
  let acc = offset;
  const out: React.ReactNode[] = [];
  segs.forEach(([a, b], i) => {
    const from = Math.round(acc * fps);
    const len = Math.round((b - a) * fps);
    out.push(
      <Sequence key={i} from={from} durationInFrames={len} layout="none">
        <OffthreadVideo src={src(ep)} trimBefore={Math.round(a * fps)} muted style={{width: 1080, height: 1920, position: 'absolute'}} />
      </Sequence>,
    );
    acc += b - a;
  });
  const last = segs[segs.length - 1][1];
  out.push(
    <Sequence key="hold" from={Math.round(acc * fps)} layout="none">
      <Freeze frame={0}>
        <OffthreadVideo src={src(ep)} trimBefore={Math.round(last * fps) - 1} muted style={{width: 1080, height: 1920, position: 'absolute'}} />
      </Freeze>
    </Sequence>,
  );
  return <>{out}</>;
};

const Region: React.FC<{ep: EpisodeConfig; spec: RegionSpec; y0: number; y1: number; dim: number}> = ({ep, spec, y0, y1, dim}) => {
  const {fps} = useVideoConfig();
  const f = 10;
  const mask = `linear-gradient(to bottom, ${y0 <= 0 ? '#000 0px' : `transparent ${y0 - f}px, #000 ${y0 + f}px`}, ${
    y1 >= 1920 ? '#000 1920px' : `#000 ${y1 - f}px, transparent ${y1 + f}px`
  })`;
  let content: React.ReactNode;
  if (Array.isArray(spec)) {
    content = <LiveClips ep={ep} segs={spec} />;
  } else {
    const still = <Img src={staticFile(`roulette/freeze_${spec.freeze.toFixed(2)}.png`)} style={{width: 1080, height: 1920, position: 'absolute'}} />;
    content =
      spec.live && spec.liveFrom !== undefined ? (
        <>
          <Sequence durationInFrames={Math.round(spec.liveFrom * fps)} layout="none">
            {still}
          </Sequence>
          <LiveClips ep={ep} segs={spec.live} offset={spec.liveFrom} />
        </>
      ) : (
        still
      );
  }
  return (
    <AbsoluteFill style={{WebkitMaskImage: mask, filter: dim > 0 ? `brightness(${1 - dim}) saturate(${1 - dim * 0.5})` : undefined}}>{content}</AbsoluteFill>
  );
};

export const Roulette: React.FC<{ep: EpisodeConfig; spin: SpinSpec; dim: {top: number; middle: number; bottom: number}}> = ({ep, spin, dim}) => {
  const r = ep.roulette.regions;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Region ep={ep} spec={spin.top} y0={r.top[0]} y1={r.top[1]} dim={dim.top} />
      <Region ep={ep} spec={spin.middle} y0={r.middle[0]} y1={r.middle[1]} dim={dim.middle} />
      <Region ep={ep} spec={spin.bottom} y0={r.bottom[0]} y1={r.bottom[1]} dim={dim.bottom} />
    </AbsoluteFill>
  );
};
