// Render a contact sheet of stills at given times (seconds) with one bundle.
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
const times = process.argv.slice(3).map(Number);
const out = process.argv[2];
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const browserExecutable = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const composition = await selectComposition({serveUrl, id: 'Episode', browserExecutable});
for (const t of times) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(t * 60));
  await renderStill({serveUrl, composition, frame, output: `${out}/t${t.toFixed(2)}.jpg`, imageFormat: 'jpeg', scale: 0.33, browserExecutable, timeoutInMilliseconds: 120000});
  console.log('still', t);
}
