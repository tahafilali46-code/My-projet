import React, {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

export const TITLE_FONT = 'NRTitle';
export const CAPTION_FONT = 'NRCaption';

let loaded: Promise<void> | null = null;
const loadFonts = () => {
  if (!loaded) {
    const faces = [
      new FontFace(TITLE_FONT, `url(${staticFile('assets/fonts/anton-latin-400-normal.woff2')}) format('woff2')`),
      new FontFace(CAPTION_FONT, `url(${staticFile('assets/fonts/oswald-latin-700-normal.woff2')}) format('woff2')`, {weight: '700'}),
    ];
    loaded = Promise.all(faces.map((f) => f.load().then((ff) => { document.fonts.add(ff); }))).then(() => undefined);
  }
  return loaded;
};

/** Blocks rendering until the episode fonts are ready. */
export const FontLoader: React.FC = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => { loadFonts().then(() => continueRender(handle)); }, [handle]);
  return null;
};
