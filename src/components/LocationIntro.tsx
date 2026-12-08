import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig, spring} from 'remotion';
import {geoConicConformal, geoPath, geoGraticule10} from 'd3-geo';
import {feature} from 'topojson-client';
import world from 'world-atlas/countries-50m.json';
import {EpisodeConfig} from '../lib/types';
import {TITLE_FONT, CAPTION_FONT} from './Fonts';
import {prog, clamp01, windowOpacity, lerp} from '../lib/util';

const W = 1080, H = 1920;

/** Dark tactical map: highlight the country, zoom to the region, then hand over to the establishing shot.
 *  HUD labels (country / region / season) reveal with their narration words. */
export const LocationIntro: React.FC<{cfg: EpisodeConfig; mapFrom: number; mapTo: number; hudTo: number; labelTimes: number[]}> = ({cfg, mapFrom, mapTo, hudTo, labelTimes}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const loc = cfg.location;
  const geo = useMemo(() => {
    const countries = (feature(world as any, (world as any).objects.countries) as any).features as any[];
    const target = countries.find((c) => String(c.id).padStart(3, '0') === loc.countryIso);
    const proj = geoConicConformal().parallels([49, 77]).rotate([96, 0]).center([0, 58]);
    proj.fitExtent([[40, 520], [W - 40, 1400]], target);
    const path = geoPath(proj);
    const others = countries.filter((c) => c !== target).map((c) => path(c)).filter(Boolean).join(' ');
    const pin = proj([loc.lon, loc.lat]) as [number, number];
    return {others, target: path(target) as string, grat: path(geoGraticule10()) as string, pin};
  }, [loc]);

  const mapOp = windowOpacity(t, mapFrom, mapTo, 0.25, 0.45);
  const zoomU = prog(t, labelTimes[1] - 0.3, mapTo);
  const scale = lerp(1.0, 5.2, zoomU) * lerp(0.92, 1, prog(t, mapFrom, labelTimes[1]));
  const [px, py] = geo.pin;
  const tx = lerp(0, W / 2 - px, zoomU), ty = lerp(0, H * 0.47 - py, zoomU);
  const highlight = clamp01((t - labelTimes[0] + 0.1) * 3);
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);

  const label = (i: number, k: string, v: string) => {
    const s = spring({frame: frame - Math.round(labelTimes[i] * fps), fps, config: {damping: 14, stiffness: 160}});
    const vis = t >= labelTimes[i] - 0.02 ? 1 : 0;
    return (
      <div key={k} style={{opacity: vis * clamp01(s * 1.4), transform: `translateX(${(1 - s) * -60}px)`, display: 'flex', alignItems: 'baseline', gap: 18, marginBottom: 14}}>
        <div style={{width: 10, height: 44, background: '#e3101a', boxShadow: '0 0 14px #f00', alignSelf: 'center'}} />
        <span style={{fontFamily: CAPTION_FONT, fontWeight: 700, fontSize: 40, color: '#9fb3d6', letterSpacing: 4}}>{k}:</span>
        <span style={{fontFamily: TITLE_FONT, fontSize: 64, color: '#fff', letterSpacing: 3, textShadow: '0 0 18px rgba(255,0,0,0.6), 0 3px 0 #000'}}>{v}</span>
      </div>
    );
  };
  const hudOp = windowOpacity(t, mapFrom, hudTo, 0.2, 0.35);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {mapOp > 0 && (
        <AbsoluteFill style={{opacity: mapOp, background: 'radial-gradient(ellipse at 50% 45%, #0b1424 0%, #020306 75%)'}}>
          <svg width={W} height={H} style={{position: 'absolute', inset: 0, transform: `translate(${tx}px, ${ty}px) scale(${scale})`, transformOrigin: `${px}px ${py}px`}}>
            <defs>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
              <linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff2a35" /><stop offset="1" stopColor="#7a0008" /></linearGradient>
            </defs>
            <path d={geo.grat} fill="none" stroke="#2a4a7a" strokeOpacity={0.35} strokeWidth={1 / scale} />
            <path d={geo.others} fill="#121822" stroke="#3a5378" strokeOpacity={0.6} strokeWidth={1.2 / scale} />
            <path d={geo.target} fill="#1a1016" stroke="#ff3040" strokeWidth={2.2 / scale} />
            <path d={geo.target} fill="url(#cr)" fillOpacity={0.55 * highlight} stroke="#ff4050" strokeOpacity={highlight} strokeWidth={3 / scale} filter="url(#glow)" />
            {t > labelTimes[1] - 0.3 && (
              <g transform={`translate(${px}, ${py})`} opacity={clamp01((t - labelTimes[1] + 0.3) * 3)}>
                <circle r={(14 + pulse * 26) / scale} fill="none" stroke="#fff" strokeOpacity={1 - pulse} strokeWidth={2 / scale} />
                <circle r={7 / scale} fill="#fff" filter="url(#glow)" />
                <line x1={-40 / scale} x2={40 / scale} y1={0} y2={0} stroke="#ff3040" strokeWidth={1.5 / scale} />
                <line y1={-40 / scale} y2={40 / scale} x1={0} x2={0} stroke="#ff3040" strokeWidth={1.5 / scale} />
              </g>
            )}
          </svg>
          {/* scanlines */}
          <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0 2px, rgba(0,0,0,0) 2px 5px)'}} />
        </AbsoluteFill>
      )}
      <div style={{position: 'absolute', left: 70, top: 230, opacity: hudOp}}>
        {label(0, 'COUNTRY', loc.country)}
        {label(1, 'REGION', loc.region)}
        {label(2, 'SEASON', loc.season)}
      </div>
    </AbsoluteFill>
  );
};
