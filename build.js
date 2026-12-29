/**
 * Builds the site into dist/. No dependencies: `node build.js`.
 *
 * Pages are src/pages/*.html: a JSON block of settings, then the body. Links
 * between pages are relative, so the site works at any address. The address
 * itself (canonical links, sitemap, share images) comes from SITE_URL, which
 * the deploy sets.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const src = path.join(__dirname, 'src');
const out = path.join(__dirname, 'dist');
const site = (process.env.SITE_URL || 'http://localhost:8000').replace(/\/$/, '');
const year = new Date().getFullYear();
const EMAIL = 'expera.forge@gmail.com';

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(src, 'assets'), path.join(out, 'assets'), { recursive: true });
fs.cpSync(path.join(src, 'js'), path.join(out, 'js'), { recursive: true });
fs.cpSync(path.join(src, 'css'), path.join(out, 'css'), { recursive: true });
const version = crypto.createHash('sha1');
for (const f of ['css/site.css', 'js/page.js', 'js/life.js']) version.update(fs.readFileSync(path.join(src, f)));
const v = version.digest('hex').slice(0, 8);
// The module imports its neighbour by name, so that name needs the version too.
const pageJs = path.join(out, 'js/page.js');
fs.writeFileSync(pageJs, fs.readFileSync(pageJs, 'utf8').replace("'./life.js'", `'./life.js?v=${v}'`));

const test = subject => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent('Phone model:\nAndroid or iPhone:\n')}`;
const choices = JSON.parse(fs.readFileSync(path.join(src, 'data/choices.json'), 'utf8'));

const effects = list => list.map(([what, by]) => `<li>${what} ${by > 0 ? 'up' : 'down'} ${Math.abs(by)}</li>`).join('');
const dilemmas = choices.map((d, i) => `
        <article class="dilemma" aria-labelledby="d${i}">
          <p class="when">${d.when}</p>
          <h3 id="d${i}" tabindex="-1">${d.title}</h3>
          <p class="told">${d.text}</p>
          <ul class="options" role="list">${d.options.map((o, k) => `
            <li class="option">
              <button type="button" aria-controls="d${i}o${k}"><b>${o.title}</b> <span>${o.desc}</span></button>
              <div class="outcome" id="d${i}o${k}">${o.result ? `<p>${o.result}</p>` : ''}<ul role="list">${effects(o.effects)}</ul></div>
            </li>`).join('')}
          </ul>
          <button type="button" class="next" hidden>${i < choices.length - 1 ? 'Grow up a bit' : 'Start again from age four'}</button>
        </article>`).join('');

const NAV = [['', 'The game'], ['games-like-bitlife/', 'Games like BitLife'], ['support/', 'Support']];
const FOOT = [
  ['The game', [['', 'Home'], ['support/', 'Support'], ['press/', 'Press kit']]],
  ['Reading', [['games-like-bitlife/', 'Games like BitLife'], ['life-sim-reviews/', 'What 16,327 reviews say']]],
  ['Legal', [['privacy/', 'Privacy policy'], ['terms/', 'Terms of use']]],
];

const urls = [];
for (const file of fs.readdirSync(path.join(src, 'pages'))) {
  const raw = fs.readFileSync(path.join(src, 'pages', file), 'utf8');
  const [, head, body] = raw.match(/^<!--([\s\S]*?)-->\s*([\s\S]*)$/);
  const page = JSON.parse(head);
  const name = file.replace('.html', '');
  const slug = name === 'index' ? '' : name === '404' ? '404.html' : `${name}/`;
  // The error page is served from any depth, so its links start at the root.
  const root = name === 'index' ? '' : name === '404' ? `${new URL(site).pathname.replace(/\/$/, '')}/` : '../';
  const link = to => (to === slug ? './' : `${root}${to}` || './');
  const url = `${site}/${slug}`;
  const org = { '@type': 'Organization', name: 'Expera Forge', url: `${site}/`, logo: `${site}/assets/icon.png`, email: EMAIL };
  const graph = [];
  if (name === 'index') {
    graph.push(
      { '@type': 'WebSite', name: 'Lifetimes', url: `${site}/`, publisher: org },
      {
        '@type': ['VideoGame', 'MobileApplication'], name: 'Lifetimes', url: `${site}/`, description: page.description,
        image: `${site}/assets/og.jpg`, applicationCategory: 'GameApplication', operatingSystem: 'Android, iOS', gamePlatform: ['Android', 'iOS'],
        genre: ['Life simulator', 'Text-based game', 'Simulation'], playMode: 'SinglePlayer', inLanguage: 'en', publisher: org, author: org,
      },
      {
        '@type': 'VideoObject', name: 'Lifetimes trailer', description: 'One life in Lifetimes, from birth to 75, shown on a phone.',
        thumbnailUrl: `${site}/assets/media/trailer.webp`, contentUrl: `${site}/assets/media/trailer.mp4`, uploadDate: '2026-12-29T12:00:00Z', duration: 'PT51S',
      },
    );
  } else if (name !== '404') {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Lifetimes', item: `${site}/` }, { '@type': 'ListItem', position: 2, name: page.crumb, item: url }] });
    if (page.article) graph.push({ '@type': 'Article', headline: page.h1, description: page.description, datePublished: page.article, dateModified: page.modified || page.article, image: `${site}/assets/og.jpg`, author: org, publisher: org, mainEntityOfPage: url });
  }
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${page.title}</title>
<meta name="description" content="${page.description}">
${name === '404' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta name="theme-color" content="${page.theme || '#E3ECEA'}">
<meta property="og:type" content="${page.article ? 'article' : 'website'}">
<meta property="og:site_name" content="Lifetimes">
<meta property="og:title" content="${page.share || page.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${site}/assets/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A city across a river at dawn, with a young tree and a playground on the near bank, and the words: One life, a year at a time.">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}assets/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="${root}assets/apple-touch-icon.png">
<link rel="preload" href="${root}assets/fonts/literata.woff2" as="font" type="font/woff2" crossorigin>
${name === 'index' ? '<link rel="preload" as="image" href="assets/art/still-phone.webp" media="(max-width: 719px) and (orientation: portrait)" fetchpriority="high">\n<link rel="preload" as="image" href="assets/art/still-wide.webp" media="(min-width: 720px), (orientation: landscape)" fetchpriority="high">' : ''}
<link rel="stylesheet" href="${root}css/site.css?v=${v}">
${graph.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>` : ''}
</head>
<body class="${name === 'index' ? 'home' : 'inner'}">
<a class="skip" href="#main">Skip to the page</a>
<header class="top">
  <a class="mark" href="${link('')}"><img src="${root}assets/icon-96.webp" alt="" width="34" height="34">Lifetimes</a>
  <nav aria-label="Main">
    ${NAV.map(([to, text]) => `<a href="${link(to)}"${to === slug ? ' aria-current="page"' : ''}>${text}</a>`).join('\n    ')}
    <a class="ask" href="${name === 'index' ? '' : root || './'}#test">Help test it</a>
  </nav>
</header>
${body.replace(/\{\{root\}\}/g, root).replace(/\{\{email\}\}/g, EMAIL).replace(/\{\{dilemmas\}\}/g, dilemmas).replace(/\{\{mail:(.*?)\}\}/g, (_, s) => test(s).replace(/&/g, '&amp;'))}
<footer class="foot">
  <div class="wrap">
    ${FOOT.map(([title, links]) => `<div><h2>${title}</h2><ul role="list">${links.map(([to, text]) => `<li><a href="${link(to)}">${text}</a></li>`).join('')}</ul></div>`).join('\n    ')}
    <p>Lifetimes is made by Expera Forge. © ${year}<br><a href="mailto:${EMAIL}">${EMAIL}</a><br>The music in Lifetimes was made with ElevenLabs, an AI music generator.</p>
  </div>
</footer>
<script type="module" src="${root}js/page.js?v=${v}"></script>
</body>
</html>
`;
  const to = path.join(out, name === '404' ? '404.html' : path.join(slug, 'index.html'));
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, html);
  if (name !== '404') urls.push([url, page.modified || page.article]);
}
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `  <url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`${urls.length + 1} pages for ${site}`);
