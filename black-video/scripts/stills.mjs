// Renders check stills at 2, 10, 20, 35, 55, 63 s into out/still-<s>s.png
import {execSync} from 'node:child_process';

const times = [2, 10, 20, 35, 55, 63];
const browser = process.env.REMOTION_BROWSER ? ` --browser-executable=${process.env.REMOTION_BROWSER}` : '';
for (const t of times) {
  const cmd = `npx remotion still Black out/still-${t}s.png --frame=${Math.round(t * 30)}${browser}`;
  console.log(cmd);
  execSync(cmd, {stdio: 'inherit'});
}
