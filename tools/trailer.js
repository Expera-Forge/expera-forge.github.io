/**
 * Cuts the trailer from phone recordings in art-src/phone (lt1, lt3, lt4, lt5):
 * each shot sits over this site's own scene at a matching age.
 *   node build.js && node tools/trailer.js <folder with the game's music>
 * Needs Playwright, Chrome and ffmpeg.
 */
const { execSync, execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const serve = require('./serve');
const run = promisify(execFile);
const dir = path.join(__dirname, '..', 'art-src', 'phone');
const out = path.join(__dirname, '..', 'src', 'assets', 'media');
const music = process.argv[2];
// recording, from, seconds, the scene's age, caption
const SHOTS = [
  ['lt1', 13.6, 3.2, 1, 'You’re born somewhere, to somebody'],
  ['lt1', 21, 2.4, 1, 'You’re born somewhere, to somebody'],
  ['lt3', 1.6, 3, 4, 'Life asks you things'],
  ['lt3', 6, 2.6, 4, 'Life asks you things'],
  ['lt3', 14.2, 3, 4, 'You live with the answer'],
  ['lt3', 25.6, 4.4, 8, 'A year goes by'],
  ['lt4', 0.8, 2.6, 34, 'Then a lot of them'],
  ['lt4', 9, 5.6, 34, 'There’s work'],
  ['lt4', 23, 2.6, 46, 'There are people'],
  ['lt4', 54, 5, 46, 'There’s somewhere to go'],
  ['lt5', 31.4, 6, 76, 'One day you’re 75'],
  ['lt5', 46.6, 3, 76, 'Some of it stayed with you'],
  ['lt5', 10.8, 3.4, 34, 'And the family carries on'],
];
const PH = { w: 446, h: 996, x: 1230, y: 42 };

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const server = await serve(0);
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForSelector('.is-drawn', { state: 'attached' });
  await page.addStyleTag({ content: `.hero, .top, .band > *, .still, .lines li { opacity: 0 !important; transition: none !important }
    .cap { position: fixed; z-index: 99; inset: 0; color: #FBFCF7; background: linear-gradient(90deg, rgb(12 20 28 / .72), rgb(12 20 28 / .4) 60%, rgb(12 20 28 / .5)); }
    .cap p { position: absolute; left: 130px; top: 300px; width: 900px; font: 560 104px/1.08 Literata; letter-spacing: -.025em; text-wrap: balance; }
    .cap img { position: absolute; left: 130px; top: 130px; border-radius: 22px; }` });
  const plate = async (age, text, name, end) => {
    await page.evaluate(([age, text, end]) => {
      document.querySelector('.cap')?.remove();
      const i = document.querySelector('#age'); i.value = age; i.dispatchEvent(new Event('input'));
      const d = document.createElement('div'); d.className = 'cap';
      d.innerHTML = `${end ? '<img src="assets/icon.png" width="112" height="112">' : ''}<p></p>`;
      d.querySelector('p').textContent = text; document.body.append(d);
    }, [age, text, end]);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(dir, name) });
  };
  const names = new Map();
  for (const [, , , age, text] of SHOTS) if (!names.has(age + text)) { names.set(age + text, `plate${names.size}.png`); await plate(age, text, names.get(age + text)); }
  await plate(1, 'One life, a\u00a0year at a\u00a0time', 'plate-end.png', true);
  await page.setViewportSize({ width: PH.w, height: PH.h });
  await page.setContent(`<body style="margin:0;background:#000"><div style="width:100%;height:${PH.h}px;border-radius:46px;background:#fff"></div>`);
  await page.screenshot({ path: path.join(dir, 'mask.png') });
  await browser.close(); server.close();

  const code = ['-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', '30'];
  const clip = i => path.join(dir, `cut${i}.mp4`);
  // A recording has no frames while nothing moves, so it is evened out before it is cut.
  const cut = async (s, i) => {
    const [file, from, secs, age, text] = s;
    const first = i === 0 || SHOTS[i - 1][4] !== text, last = SHOTS[i + 1]?.[4] !== text;
    const fades = `${first ? ',fade=in:0:8' : ''}${last ? `,fade=out:st=${secs - 0.27}:d=0.27` : ''}`;
    await run('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-t', secs, '-i', path.join(dir, names.get(age + text)), '-t', from + secs + 1, '-i', path.join(dir, `${file}.mp4`), '-loop', '1', '-t', secs, '-i', path.join(dir, 'mask.png'),
      '-filter_complex', `[1:v]fps=30,trim=start=${from}:duration=${secs},setpts=PTS-STARTPTS,scale=${PH.w}:${PH.h},setsar=1,tpad=stop_mode=clone:stop_duration=1[p];[2:v]format=gray,fps=30[m];[p][m]alphamerge[q];[0:v]fps=30[b];[b][q]overlay=${PH.x}:${PH.y}:shortest=1${fades}`, '-t', secs, ...code, clip(i)].map(String));
  };
  for (let i = 0; i < SHOTS.length; i += 4) await Promise.all(SHOTS.slice(i, i + 4).map((s, k) => cut(s, i + k)));
  const n = SHOTS.length;
  await run('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-t', '4', '-i', path.join(dir, 'plate-end.png'), '-vf', 'fade=in:0:12,fade=out:st=3.4:d=0.6', ...code, clip(n)]);
  const list = path.join(dir, 'cuts.txt');
  fs.writeFileSync(list, [...SHOTS, 0].map((_, i) => `file 'cut${i}.mp4'`).join('\n'));
  const total = SHOTS.reduce((t, s) => t + s[2], 4), turn = SHOTS.slice(0, 10).reduce((t, s) => t + s[2], 0);
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', path.join(music, 'childhood.mp3'), '-i', path.join(music, 'oldAge.mp3'),
    '-filter_complex', `[1:a]atrim=0:${turn + 1.5},asetpts=PTS-STARTPTS[a];[2:a]atrim=0:${total - turn + 1.5},asetpts=PTS-STARTPTS[b];[a][b]acrossfade=d=3,afade=in:d=0.6,afade=out:st=${total - 2.5}:d=2.5,loudnorm=I=-18:TP=-2[o]`,
    '-map', '0:v', '-map', '[o]', '-t', String(total), '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', path.join(out, 'trailer.mp4')]);
  console.log(`${total.toFixed(1)} seconds`);
})();
