import React from 'react';

/**
 * Tiny vector flags (3:2), drawn in code so no emoji font / network is needed.
 * Add a country by adding an entry below. Unknown codes render as a text badge.
 */
const h3 = (a: string, b: string, c: string) => (
  <>
    <rect width="30" height="7" fill={a} />
    <rect y="6.66" width="30" height="7" fill={b} />
    <rect y="13.33" width="30" height="6.67" fill={c} />
  </>
);
const v3 = (a: string, b: string, c: string) => (
  <>
    <rect width="10.2" height="20" fill={a} />
    <rect x="10" width="10.2" height="20" fill={b} />
    <rect x="20" width="10" height="20" fill={c} />
  </>
);
const star = (cx: number, cy: number, r: number, fill: string) => {
  const pts = Array.from({length: 10}, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.42 : r;
    return `${cx + Math.cos(a) * rr},${cy + Math.sin(a) * rr}`;
  }).join(' ');
  return <polygon points={pts} fill={fill} />;
};

const FLAGS: Record<string, React.ReactNode> = {
  DE: h3('#000', '#dd0000', '#ffce00'),
  RU: h3('#fff', '#0039a6', '#d52b1e'),
  NL: h3('#ae1c28', '#fff', '#21468b'),
  HU: h3('#ce2939', '#fff', '#477050'),
  AT: h3('#ed2939', '#fff', '#ed2939'),
  BG: h3('#fff', '#00966e', '#d62612'),
  UA: (
    <>
      <rect width="30" height="10" fill="#0057b7" />
      <rect y="10" width="30" height="10" fill="#ffd700" />
    </>
  ),
  PL: (
    <>
      <rect width="30" height="10" fill="#fff" />
      <rect y="10" width="30" height="10" fill="#dc143c" />
    </>
  ),
  FR: v3('#002395', '#fff', '#ed2939'),
  IT: v3('#009246', '#fff', '#ce2b37'),
  IE: v3('#169b62', '#fff', '#ff883e'),
  RO: v3('#002b7f', '#fcd116', '#ce1126'),
  BE: v3('#000', '#fdda24', '#ef3340'),
  NG: v3('#008751', '#fff', '#008751'),
  MX: (
    <>
      {v3('#006847', '#fff', '#ce1126')}
      <circle cx="15" cy="10" r="2.6" fill="#8c6d2c" />
    </>
  ),
  CA: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect width="7.5" height="20" fill="#d52b1e" />
      <rect x="22.5" width="7.5" height="20" fill="#d52b1e" />
      <polygon
        points="15,3.5 16.2,6.5 18.2,5.8 17.4,9.6 20,8.4 19.4,10.6 21,11 17.2,13.6 17.6,15 15.4,14.6 15.4,17 14.6,17 14.6,14.6 12.4,15 12.8,13.6 9,11 10.6,10.6 10,8.4 12.6,9.6 11.8,5.8 13.8,6.5"
        fill="#d52b1e"
      />
    </>
  ),
  JP: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <circle cx="15" cy="10" r="6" fill="#bc002d" />
    </>
  ),
  KR: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <circle cx="15" cy="10" r="5" fill="#cd2e3a" />
      <path d="M10,10 a5,5 0 0,0 10,0 a2.5,2.5 0 0,0 -5,0 a2.5,2.5 0 0,1 -5,0" fill="#0047a0" />
    </>
  ),
  CN: (
    <>
      <rect width="30" height="20" fill="#de2910" />
      {star(5, 5, 3, '#ffde00')}
    </>
  ),
  VN: (
    <>
      <rect width="30" height="20" fill="#da251d" />
      {star(15, 10, 6, '#ffff00')}
    </>
  ),
  PH: (
    <>
      <rect width="30" height="10" fill="#0038a8" />
      <rect y="10" width="30" height="10" fill="#ce1126" />
      <polygon points="0,0 17.3,10 0,20" fill="#fff" />
      <circle cx="5.8" cy="10" r="2.2" fill="#fcd116" />
    </>
  ),
  ES: (
    <>
      <rect width="30" height="20" fill="#aa151b" />
      <rect y="5" width="30" height="10" fill="#f1bf00" />
    </>
  ),
  PT: (
    <>
      <rect width="30" height="20" fill="#ff0000" />
      <rect width="12" height="20" fill="#006600" />
      <circle cx="12" cy="10" r="3.5" fill="#ffcc00" />
    </>
  ),
  US: (
    <>
      {Array.from({length: 13}, (_, i) => (
        <rect key={i} y={(i * 20) / 13} width="30" height={20 / 13 + 0.05} fill={i % 2 ? '#fff' : '#b22234'} />
      ))}
      <rect width="13" height={(20 / 13) * 7} fill="#3c3b6e" />
    </>
  ),
  PR: (
    <>
      {Array.from({length: 5}, (_, i) => (
        <rect key={i} y={i * 4} width="30" height="4.05" fill={i % 2 ? '#fff' : '#ed0000'} />
      ))}
      <polygon points="0,0 17.3,10 0,20" fill="#0050f0" />
      {star(5.8, 10, 3, '#fff')}
    </>
  ),
  GB: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0,0 L30,20 M30,0 L0,20" stroke="#fff" strokeWidth="4" />
      <path d="M0,0 L30,20 M30,0 L0,20" stroke="#c8102e" strokeWidth="1.5" />
      <path d="M15,0 V20 M0,10 H30" stroke="#fff" strokeWidth="6" />
      <path d="M15,0 V20 M0,10 H30" stroke="#c8102e" strokeWidth="3.4" />
    </>
  ),
  SCO: (
    <>
      <rect width="30" height="20" fill="#005eb8" />
      <path d="M0,0 L30,20 M30,0 L0,20" stroke="#fff" strokeWidth="3.4" />
    </>
  ),
  BR: (
    <>
      <rect width="30" height="20" fill="#009c3b" />
      <polygon points="15,2.5 27.5,10 15,17.5 2.5,10" fill="#ffdf00" />
      <circle cx="15" cy="10" r="4.2" fill="#002776" />
    </>
  ),
  AU: (
    <>
      <rect width="30" height="20" fill="#012169" />
      {star(7.5, 15, 2.4, '#fff')}
      {star(23, 5, 1.4, '#fff')}
      {star(23, 16, 1.4, '#fff')}
      {star(26.5, 9.5, 1.4, '#fff')}
      {star(19.5, 9, 1.4, '#fff')}
    </>
  ),
  IN: (
    <>
      {h3('#ff9933', '#fff', '#138808')}
      <circle cx="15" cy="10" r="2.3" fill="none" stroke="#000080" strokeWidth="0.6" />
    </>
  ),
  GR: (
    <>
      {Array.from({length: 9}, (_, i) => (
        <rect key={i} y={(i * 20) / 9} width="30" height={20 / 9 + 0.05} fill={i % 2 ? '#fff' : '#0d5eaf'} />
      ))}
      <rect width="11" height={(20 / 9) * 5} fill="#0d5eaf" />
      <path d={`M5.5,0 V${(20 / 9) * 5} M0,${(20 / 9) * 2.5} H11`} stroke="#fff" strokeWidth="2.2" />
    </>
  ),
  HT: (
    <>
      <rect width="30" height="10" fill="#00209f" />
      <rect y="10" width="30" height="10" fill="#d21034" />
    </>
  ),
  CZ: (
    <>
      <rect width="30" height="10" fill="#fff" />
      <rect y="10" width="30" height="10" fill="#d7141a" />
      <polygon points="0,0 15,10 0,20" fill="#11457e" />
    </>
  ),
  SE: (
    <>
      <rect width="30" height="20" fill="#006aa7" />
      <path d="M11,0 V20 M0,10 H30" stroke="#fecc00" strokeWidth="4" />
    </>
  ),
  NO: (
    <>
      <rect width="30" height="20" fill="#ba0c2f" />
      <path d="M11,0 V20 M0,10 H30" stroke="#fff" strokeWidth="5" />
      <path d="M11,0 V20 M0,10 H30" stroke="#00205b" strokeWidth="2.6" />
    </>
  ),
  IS: (
    <>
      <rect width="30" height="20" fill="#02529c" />
      <path d="M11,0 V20 M0,10 H30" stroke="#fff" strokeWidth="5" />
      <path d="M11,0 V20 M0,10 H30" stroke="#dc1e35" strokeWidth="2.6" />
    </>
  ),
  FI: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <path d="M11,0 V20 M0,10 H30" stroke="#002f6c" strokeWidth="5" />
    </>
  ),
  DK: (
    <>
      <rect width="30" height="20" fill="#c60c30" />
      <path d="M11,0 V20 M0,10 H30" stroke="#fff" strokeWidth="3" />
    </>
  ),
};

export const Flag: React.FC<{code: string; width: number}> = ({code, width}) => {
  const c = (code || '').toUpperCase();
  const h = (width * 2) / 3;
  const shape = FLAGS[c];
  return (
    <div
      style={{
        width,
        height: h,
        boxShadow: '0 0 0 2px rgba(0,0,0,0.85), 0 2px 8px rgba(0,0,0,0.8)',
        borderRadius: 3,
        overflow: 'hidden',
        flexShrink: 0,
        filter: 'saturate(0.75) brightness(0.85) sepia(0.15)',
        background: '#222',
      }}
    >
      {shape ? (
        <svg viewBox="0 0 30 20" width={width} height={h} preserveAspectRatio="none">
          {shape}
        </svg>
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ddd',
            fontFamily: 'Oswald',
            fontSize: h * 0.6,
          }}
        >
          {c || '??'}
        </div>
      )}
    </div>
  );
};
