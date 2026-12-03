// node scripts/stills_fast.mjs <CompositionId> <outPrefix> <sec> [sec ...]
// Bundles once and renders many stills (much faster than calling `remotion still` repeatedly).
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';

const [id, prefix, ...secs] = process.argv.slice(2);
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const browserExecutable = process.env.REMOTION_BROWSER || null;
const composition = await selectComposition({serveUrl, id, browserExecutable});
for (const s of secs) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(Number(s) * composition.fps));
  const output = `${prefix}-${s}.png`;
  await renderStill({composition, serveUrl, output, frame, browserExecutable, imageFormat: 'png'});
  console.log(output);
}
console.log(`duration: ${(composition.durationInFrames / composition.fps).toFixed(2)} s`);
