/**
 * Checks the built site: accessibility (axe) on every page at two sizes,
 * broken links and anchors, headings, titles, console errors, overflow.
 *   node build.js && node tools/audit.js <folder with axe-core installed>
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const serve = require('./serve');
const axe = fs.readFileSync(path.join(process.argv[2], 'node_modules/axe-core/axe.min.js'), 'utf8');
const PAGES = ['', 'games-like-bitlife/', 'life-sim-reviews/', 'press/', 'support/', 'privacy/', 'terms/', '404.html'];

(async () => {
  const server = await serve(0);
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ channel: 'chrome' });
  let bad = 0;
  const say = (...a) => { bad++; console.log(...a); };
  const links = new Set();
  const check = async (page, name, vp) => {
    for (const v of (await page.evaluate(() => axe.run(document, { resultTypes: ['violations'] }))).violations) say(name, vp, v.id, v.impact, v.nodes.slice(0, 4).map(n => `${n.target} ${n.failureSummary.split('\n')[1] || ''}`).join(' | '));
  };
  await Promise.all([[1440, 900], [360, 740]].map(async ([width, height]) => {
    const ctx = await browser.newContext({ viewport: { width, height }, bypassCSP: true });
    await ctx.addInitScript(axe);
    for (const p of PAGES) {
      const page = await ctx.newPage();
      page.on('pageerror', e => say(p, e.message));
      page.on('response', r => r.status() >= 400 && say(p, r.status(), r.url()));
      await page.goto(base + p);
      await page.waitForTimeout(500);
      await check(page, p || 'home', width);
      const info = await page.evaluate(() => ({
        title: document.title.length, desc: document.querySelector('meta[name=description]').content.length, h1: document.querySelectorAll('h1').length,
        over: document.documentElement.scrollWidth - innerWidth,
        skips: [...document.querySelectorAll('h1,h2,h3')].map(h => +h.tagName[1]).filter((l, i, a) => i && l > a[i - 1] + 1).length,
        small: [...document.querySelectorAll('a,button,summary,input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 24 && !e.closest('p,li,td,.skip'); }).map(e => e.textContent.slice(0, 30)),
        links: [...document.querySelectorAll('a[href],img[src]')].map(e => e.href || e.src).filter(h => h.startsWith(location.origin)),
      }));
      if (width > 1000) { info.links.forEach(l => links.add(l)); console.log(p || 'home', `title ${info.title}, description ${info.desc}`); }
      if (info.h1 !== 1 || info.over > 0 || info.skips || info.small.length || info.title > 65 || info.desc > 160) say(p, width, JSON.stringify({ ...info, links: undefined }));
      if (!p) {
        // Further down the life, and with a decision taken.
        await page.evaluate(() => { const i = document.querySelector('#age'); i.value = 34; i.dispatchEvent(new Event('input')); document.querySelector('.option button').click(); });
        await page.waitForTimeout(1200);
        await check(page, 'home at 34', width);
      }
      await page.close();
    }
    await ctx.close();
  }));
  for (const l of links) {
    const [url, hash] = l.split('#');
    const r = await fetch(url);
    if (!r.ok) say('broken', l);
    else if (hash && !(await r.text()).includes(`id="${hash}"`)) say('no such anchor', l);
  }
  console.log(`${links.size} links checked, ${bad} problems`);
  await browser.close();
  server.close();
  process.exit(bad ? 1 : 0);
})();
