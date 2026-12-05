// Rasterises each <outdir>/<id>.svg to <outdir>/<id>.png with a transparent background.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const [outdir, ...ids] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 620, height: 980 }, deviceScaleFactor: 1.6 });
  for (const id of ids) {
    const svg = fs.readFileSync(path.join(outdir, id + '.svg'), 'utf8');
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await page.screenshot({ path: path.join(outdir, id + '.png'), omitBackground: true });
  }
  await browser.close();
  console.log('rendered', ids.length, 'figures');
})();
