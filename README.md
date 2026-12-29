# Lifetimes website

The public site for the Lifetimes app. Plain HTML, CSS and JavaScript with no
dependencies: `build.js` puts the shared header, footer and search data round
each page and writes `dist/`. Links are relative, so it works at
`https://<user>.github.io/<repo>/` and on a custom domain.

    node build.js && node tools/serve.js      # http://localhost:8000

| Where | What |
| --- | --- |
| `src/pages/` | One file per page. The first line holds its title and description |
| `src/data/choices.json` | The three decisions on the home page, word for word from the game |
| `src/js/life.js` | Draws the opening scene |
| `src/js/page.js` | Scroll and slider, decisions, places |
| `src/css/site.css` | All styles; colours are at the top |

## Adding the screenshots and trailer

They go in the `look` section of `src/pages/index.html`: one slot for the
trailer (16:9) and four for phone screenshots (9:19.5, saved as WebP). Put the
files in `src/assets/media/` and replace the `<p>` in each slot:

    <img src="{{root}}assets/media/story.webp" alt="What it shows" width="1080" height="2340" loading="lazy">
    <video src="{{root}}assets/media/trailer.mp4" poster="{{root}}assets/media/trailer.webp" controls preload="none" playsinline></video>

## Art

The scenes come from the game's own drawing code. To make them again, with the
Lifetimes repo beside this one, run each mode of `tools/render-art.js`, then
`python tools/encode_art.py`. `tools/stills.js` makes the still pictures and
the share image from the built site.

## Checks

    npm i --prefix <a folder outside this repo> axe-core
    node tools/audit.js <that folder>   # accessibility, links, headings, overflow
    node tools/behaviour.js             # keyboard, no script, no motion, frame times
    node tools/contrast.js              # headline against the painted sky

They need Playwright (`npm i -g playwright`) and Chrome.

## Deploy

1. Create a GitHub repo and push this folder to its `main` branch.
2. Repo Settings, Pages, Build and deployment, Source: GitHub Actions.
3. Every push to `main` builds and deploys. The workflow gives the build the
   site's address for the sitemap and share links.

Then set `PRIVACY_URL` and `TERMS_URL` in the app's `constants/legal.ts` to
the deployed `privacy/` and `terms/` addresses.

## Keeping the privacy policy true

The policy describes what the app does today. Update it, and its date, before
releasing a version that:

- adds purchases, or another ad provider or kind of ad;
- sends anything new over the network;
- changes what a crash report contains (`services/crash/` in the app).
