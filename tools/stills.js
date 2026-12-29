/**
 * Takes the first picture of the opening view (what shows before the scene is
 * drawn, and with motion off) and the share image from the built site.
 *   node build.js && node tools/stills.js && node build.js
 * Needs Playwright (npm i -g playwright) and Chrome.
 */
const { execSync } = require('child_process');
const path = require('path');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const serve = require('./serve');
const art = path.join(__dirname, '..', 'art-src');

(async () => {
  const server = await serve(0);
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ channel: 'chrome' });
  const bare = '.hero, .top, .band > *, .still, .lines li { opacity: 0 !important; transition: none !important }';
  for (const [name, width, height, scale] of [['still-wide', 1600, 1000, 1], ['still-phone', 430, 900, 2]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
    await page.goto(url);
    await page.waitForSelector('.is-drawn', { state: 'attached' });
    await page.addStyleTag({ content: bare });
    await page.screenshot({ path: path.join(art, `${name}.png`) });
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.goto(url);
  await page.waitForSelector('.is-drawn', { state: 'attached' });
  await page.addStyleTag({ content: '.top nav, .hero p, .hero .actions, .band > *, .still { display: none !important } .hero { top: 104px } .hero h1 { font-size: 80px } .home .top { top: 10px }' });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(__dirname, '..', 'src', 'assets', 'og.jpg'), type: 'jpeg', quality: 86, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await browser.close();
  server.close();
})();
