// Render stills at given timestamps (seconds) into output/preview/ for visual QA.
// usage: node tools/preview.mjs <compositionId> <scale> t1 t2 ...
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const [id = 'wendigo-vs-itachi', scale = '0.5', ...times] = process.argv.slice(2);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'assets')});
const browserExecutable = process.env.REMOTION_BROWSER ?? '/opt/pw-browsers/chromium';
const composition = await selectComposition({serveUrl, id, browserExecutable});
const out = path.join(root, 'output/preview');
fs.mkdirSync(out, {recursive: true});
for (const t of times) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(Number(t) * composition.fps));
  const file = path.join(out, `t_${Number(t).toFixed(2).padStart(6, '0')}.png`);
  await renderStill({serveUrl, composition, frame, output: file, scale: Number(scale), browserExecutable});
  console.log('still', t, '->', path.relative(root, file));
}
