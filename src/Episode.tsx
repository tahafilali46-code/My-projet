import React from 'react';
import {AbsoluteFill, Sequence, useVideoConfig} from 'remotion';
import {EpisodeConfig} from './lib/types';
import {FontLoader} from './components/Fonts';
import {NightmareRoulette} from './components/NightmareRoulette';
import {LocationIntro} from './components/LocationIntro';
import {CinematicScene} from './components/CinematicScene';
import {AnimatedSubtitles} from './components/AnimatedSubtitles';
import {InteractiveEnding} from './components/InteractiveEnding';
import {AudioTimeline} from './components/AudioTimeline';
import {BlackCut, FlashGlitch} from './components/HorrorTransitions';
import {FilmLook} from './components/FilmLook';

/** Generic NIGHTMARE ROULETTE episode: roulette hook -> story shots -> interactive ending. */
export const Episode: React.FC<{cfg: EpisodeConfig}> = ({cfg}) => {
  const {fps} = useVideoConfig();
  const tl = cfg.timeline;
  const S = Object.fromEntries(tl.scenes.map((s) => [s.id, s]));
  const E = tl.events;
  const L = Object.fromEntries(tl.lines.map((l) => [l.id, l]));
  const f = (s: number) => Math.round(s * fps);
  const rouletteEnd = S.location.start;
  const labelTimes = [L['n05'].start, L['n06'].start, L['n07'].start];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <FontLoader />
      {/* story stills (absolute timing) */}
      <Sequence from={f(rouletteEnd - 0.1)} layout="none">
        <AbsoluteFill>
          <Sequence from={-f(rouletteEnd - 0.1)} layout="none">
            <CinematicScene shots={cfg.shots} />
          </Sequence>
        </AbsoluteFill>
      </Sequence>
      {/* location map + HUD */}
      <Sequence from={f(rouletteEnd - 0.1)} durationInFrames={f(S.hunter.start - rouletteEnd + 1)} layout="none">
        <Sequence from={-f(rouletteEnd - 0.1)} layout="none">
          <LocationIntro cfg={cfg} mapFrom={rouletteEnd} mapTo={L['n07'].start + 0.45} hudTo={S.hunter.start + 0.2} labelTimes={labelTimes} />
        </Sequence>
      </Sequence>
      {/* roulette hook + selection */}
      <Sequence from={0} durationInFrames={f(rouletteEnd + 0.12)} layout="none">
        <NightmareRoulette cfg={cfg} endTime={rouletteEnd} />
      </Sequence>
      <FilmLook grain={0.1} vignette={0.6} />
      {/* interactive ending UI */}
      <Sequence from={f(S.ending.start)} layout="none">
        <Sequence from={-f(S.ending.start)} layout="none">
          <InteractiveEnding cfg={cfg} />
        </Sequence>
      </Sequence>
      <AnimatedSubtitles lines={tl.lines} highlights={cfg.highlights} skip={cfg.noCaptions}
        top={(t) => (t < rouletteEnd ? 1478 : t >= L['n24'].start - 0.1 && t < E.cutToBlack ? 1520 : 1250)} hidden={(t) => t >= E.cutToBlack && t < S.ending.start} />
      <FlashGlitch times={[rouletteEnd - 0.05]} color="255,40,40" />
      <FlashGlitch times={[E.radioOn]} color="255,255,255" dur={0.2} />
      <FlashGlitch times={[E.cutToBlack - 0.12]} color="255,255,255" dur={0.12} />
      <BlackCut spans={[[E.cutToBlack, S.ending.start], [E.finalCut, tl.duration + 1]]} />
      <AudioTimeline src="assets/audio/master.wav" />
    </AbsoluteFill>
  );
};
