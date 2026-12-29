/** Uses the built site like a visitor: keyboard, no script, no motion, resize, frame times. node tools/behaviour.js [pictures folder] */
const { execSync } = require('child_process');
const path = require('path');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const serve = require('./serve');
const out = process.argv[2];

(async () => {
  const server = await serve(0);
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ channel: 'chrome' });
  let bad = 0;
  const ok = (what, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', what, more); };
  const open = async (opts, p = '') => { const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts }); const page = await c.newPage(); page.on('pageerror', e => ok('no errors', false, e.message)); await page.goto(url + p); await page.waitForTimeout(700); return page; };
  const shot = (page, name, full) => out && page.screenshot({ path: path.join(out, `b-${name}.png`), fullPage: !!full });
  const jobs = [
    async () => {
      const p = await open();
      const fold = await p.evaluate(() => ['.hero h1', '.hero p', '.hero .button'].every(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight; }));
      ok('headline, sentence and button fit 1280x800', fold);
      const seen = [];
      for (let i = 0; i < 9; i++) { await p.keyboard.press('Tab'); seen.push(await p.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return `${e.id || e.textContent.trim()}${r.top >= 0 && r.bottom <= innerHeight + 1 ? '' : ' OFFSCREEN'}`; })); }
      ok('tab order stays on screen', !seen.some(s => s.includes('OFFSCREEN')), seen.join(', '));
      await p.focus('#age');
      for (let i = 0; i < 12; i++) await p.keyboard.press('ArrowRight');
      await p.waitForTimeout(700);
      const at = await p.evaluate(() => ({ v: document.querySelector('#age').value, text: document.querySelector('#age').getAttribute('aria-valuetext'), line: document.querySelector('.lines .is-now p').textContent, shown: document.querySelectorAll('.lines .is-now').length }));
      ok('arrow keys age the person', +at.v > 5 && at.shown === 1, JSON.stringify(at));
      await p.focus('#age'); await p.keyboard.press('End'); await p.keyboard.press('ArrowLeft');
      ok('one step back from 90 is 89', await p.evaluate(() => document.querySelector('#age').value === '89'));
      await p.setViewportSize({ width: 700, height: 800 }); await p.waitForTimeout(900);
      ok('resized: still 89', await p.evaluate(() => document.querySelector('[data-years]').textContent === '89' && document.querySelector('#age').value === '89'));
      await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(300);
      await p.focus('#t-school'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(500);
      ok('arrow keys change the place', await p.evaluate(() => document.querySelector('.view.is-now').id === 'p-home' && document.activeElement.id === 't-home'));
      for (let i = 0; i < 3; i++) {
        await p.locator('.dilemma:visible .option button').nth(i).click();
        const n = p.locator('.next:visible');
        if (await n.count()) await n.click(); await p.waitForTimeout(200);
      }
      ok('three decisions played, and the first open again', await p.evaluate(() => document.querySelectorAll('.dilemma:not([hidden]) .is-taken').length === 0), await p.locator('.dilemma:visible h3').innerText());
    },
    async () => {
      const p = await open({ javaScriptEnabled: false });
      ok('without script: every line, place and decision is readable', await p.locator('.lines li:visible').count() === 10 && await p.locator('.view:visible').count() === 6 && await p.locator('.dilemma:visible').count() === 3, `${await p.locator('.lines li:visible').count()} ${await p.locator('.view:visible').count()} ${await p.locator('.dilemma:visible').count()}`);
      await shot(p, 'noscript', true);
    },
    async () => {
      const p = await open({ reducedMotion: 'reduce' });
      const a = await p.screenshot(); await p.waitForTimeout(700); const b = await p.screenshot();
      ok('reduced motion: nothing moves', a.equals(b));
      await shot(p, 'reduced');
    },
    async () => { const p = await open({ viewport: { width: 820, height: 1180 } }); await shot(p, 'tablet'); await p.setViewportSize({ width: 1180, height: 820 }); await p.waitForTimeout(500); await shot(p, 'tablet-turned'); },
    async () => { const p = await open({ viewport: { width: 780, height: 360 }, isMobile: true, hasTouch: true }); await shot(p, 'sideways'); },
    async () => { const p = await open({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }); await shot(p, 'small'); },
    ...['games-like-bitlife', 'life-sim-reviews', 'press', 'privacy', 'support', '404.html'].map(n => async () => { const p = await open({}, n.includes('.') ? n : n + '/'); await shot(p, 'page-' + n, true); }),
    async () => { const p = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'life-sim-reviews/'); await shot(p, 'page-reviews-phone', true); },
  ];
  await Promise.all(jobs.slice(0, 6).map(j => j()));
  await Promise.all(jobs.slice(6).map(j => j()));
  // Frame times last and alone, on a processor slowed four times.
  const p = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t = await p.evaluate(() => new Promise(done => { const times = []; let last = performance.now(); const start = last; const end = document.querySelector('.life').offsetHeight - innerHeight; const go = now => { times.push(now - last); last = now; const k = (now - start) / 6000; scrollTo({ top: end * k, behavior: 'instant' }); k < 1 ? requestAnimationFrame(go) : done(times.sort((a, b) => a - b)); }; requestAnimationFrame(go); }));
  const q = f => t[Math.floor(t.length * f)].toFixed(0);
  ok('scrolling the life on a slowed phone', +q(.95) <= 34, `middle frame ${q(.5)} ms, slowest twentieth ${q(.95)} ms`);
  await browser.close(); server.close(); process.exit(bad ? 1 : 0);
})();
