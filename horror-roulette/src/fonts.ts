import {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

const FONTS = [
  {family: 'Anton', file: 'fonts/Anton.woff2', weight: '400'},
  {family: 'Oswald', file: 'fonts/Oswald-Bold.woff2', weight: '700'},
];

let loading: Promise<void> | null = null;
const loadAll = () => {
  if (!loading) {
    loading = Promise.all(
      FONTS.map(async (f) => {
        const face = new FontFace(f.family, `url(${staticFile(f.file)}) format('woff2')`, {weight: f.weight});
        await face.load();
        document.fonts.add(face);
      }),
    ).then(() => undefined);
  }
  return loading;
};

/** Returns true once the fonts are ready; blocks rendering until then. */
export const useFonts = () => {
  const [handle] = useState(() => delayRender('Loading fonts'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadAll()
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch((e) => {
        console.error(e);
        setReady(true);
        continueRender(handle);
      });
  }, [handle]);
  return ready;
};
