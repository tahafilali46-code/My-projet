// Render a few key frames quickly (bundles once).
// usage: node scripts/stills.mjs out/stills 0.5 15 75 172 ...
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const [outDir = 'out/stills', scale = '0.5', ...frames] = process.argv.slice(2);
fs.mkdirSync(outDir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const browserExecutable = process.env.REMOTION_CHROME ?? null;
const composition = await selectComposition({serveUrl, id: 'HorrorRoulette', browserExecutable});
const list = frames.length ? frames.map(Number) : [15, 75, 150, 172, 196, 208, 228, 246, 262, 285, 315, 360];
for (const frame of list) {
  const output = path.join(outDir, `frame-${String(frame).padStart(3, '0')}.jpg`);
  await renderStill({serveUrl, composition, frame, output, scale: Number(scale), imageFormat: 'jpeg', browserExecutable});
  console.log('still', output);
}
