/*
 * The opening view: one place, watched for ninety years.
 *
 * The page scrolls and the age follows. Land, city and tree are pictures from
 * the game (tools/render-art.js), one per age, blended between; the sky, sun,
 * stars, clouds, birds, leaves, swing and kite are drawn here. Colours and
 * light come from the game's own table.
 *
 * It draws only while it is on screen and the tab is in front. With reduced
 * motion, or without scripting, the page shows a still and the story as text.
 */
const H = 340; // the scene's height in its own points, as in the game
const GROUND = H * 0.88;
const LIGHT = [
  // age, sky top, middle, horizon, sun, glow, sun height, night, tree height
  [1, '#2D3B4E', '#9B7987', '#D9B69A', '#F9E7CD', '#FDBE80', 0.788, 0, 0.335],
  [8, '#334153', '#AB867E', '#DBBE9D', '#F9E9CE', '#FDC186', 0.707, 0, 0.441],
  [16, '#415D72', '#B3A2A1', '#E5D0AE', '#FBEDD2', '#FDCF9C', 0.548, 0, 0.562],
  [24, '#47788B', '#99C2CB', '#E5E4CE', '#FBF1D8', '#FCE1BC', 0.38, 0, 0.683],
  [34, '#467B8D', '#9CC5CD', '#E7E7D1', '#FCF2D9', '#FCE8C7', 0.266, 0, 0.834],
  [46, '#4A7281', '#B2BEB8', '#EADCB8', '#FCF0D4', '#FDDAAE', 0.362, 0, 1],
  [57, '#495463', '#B18A72', '#DDBD95', '#FAE9CC', '#FDC489', 0.586, 0, 1],
  [66, '#363F50', '#8A676C', '#D29D78', '#F7E2C6', '#FCBA7A', 0.748, 0, 1],
  [76, '#283340', '#665368', '#B58171', '#F1DCC5', '#F9BC81', 0.852, 1, 1],
  [90, '#1C2C33', '#42455B', '#7E6473', '#E6D6C5', '#EFC59D', 0.927, 1, 1],
];
const AGES = LIGHT.map(l => l[0]);
const LAND_AGES = [1, 24, 46, 57, 66, 76, 90];
const INK = '#0A1A12';

/** Where each layer sits in the scene, and each tree inside its layer: x, y, w, h in points. */
const CUTS = {
  wide: {
    width: 1240, heart: 800,
    trees: { 1: [1559, 227, 1659, 352], 8: [1547, 195, 1675, 352], 16: [1532, 158, 1692, 352], 24: [1518, 121, 1710, 352], 34: [1496, 76, 1732, 352], 46: [1475, 26, 1756, 352], 57: [1475, 26, 1756, 352], 66: [1427, 26, 1756, 352], 76: [1427, 26, 1756, 352], 90: [1427, 34, 1756, 352] },
    density: 2,
  },
  phone: {
    width: 460, heart: 300,
    trees: { 1: [671, 272, 791, 423], 8: [656, 234, 810, 423], 16: [639, 189, 831, 423], 24: [621, 146, 852, 423], 34: [595, 92, 879, 423], 46: [571, 31, 908, 423], 57: [571, 31, 908, 423], 66: [513, 31, 908, 423], 76: [513, 31, 908, 423], 90: [513, 40, 908, 423] },
    density: 2.4,
  },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const RGB = LIGHT.map(l => l.slice(1, 6).map(rgb));
const css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;
const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** The two keys either side of an age, and how far between them it is. */
function between(list, age) {
  let i = list.length - 2;
  while (i > 0 && list[i] > age) i--;
  return [i, clamp((age - list[i]) / (list[i + 1] - list[i]), 0, 1)];
}

export function lightAt(age) {
  const [i, t] = between(AGES, age);
  const colour = k => RGB[i][k].map((v, n) => lerp(v, RGB[i + 1][k][n], t));
  const value = k => lerp(LIGHT[i][k], LIGHT[i + 1][k], t);
  return { top: colour(0), middle: colour(1), low: colour(2), sun: colour(3), glow: colour(4), sunY: value(6), night: value(7), tree: value(8) };
}

export function createLife(canvas, base) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const pictures = new Map();
  let W = 0, stageH = 0, band = 0, cut = CUTS.wide, cutName = 'wide', s = 1, x0 = 0, dpr = 1;
  let age = 1, clock = 0, hush = 0, changed = () => {};

  const picture = name => {
    let p = pictures.get(name);
    if (!p) {
      p = new Image();
      p.decoding = 'async';
      p.src = `${base}${name}.webp`;
      p.onload = () => { p.ready = true; changed(); };
      pictures.set(name, p);
    }
    return p.ready ? p : null;
  };

  function resize(ground) {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = box.width; stageH = box.height; band = ground;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(stageH * dpr);
    const small = W < 720 && W / stageH < 1;
    cutName = small ? 'phone' : 'wide';
    cut = CUTS[cutName];
    const groundY = stageH - band;
    s = Math.max(groundY * (small ? 0.74 : 0.88) / H, (W + 60) / cut.width);
    x0 = clamp(W * (small ? 0.64 : 0.7) - cut.heart * s, W - cut.width * s + 24, -24);
  }

  /** Everything one age needs, asked for before the reader gets there. */
  function preload(at) {
    const [i] = between(AGES, at);
    for (const a of AGES.slice(i, i + 3)) { picture(`${cutName}-tree-${a}`); picture(`${cutName}-near-${a}`); }
    const [k] = between(LAND_AGES, at);
    for (const a of LAND_AGES.slice(k, k + 2)) { picture(`${cutName}-far-${a}`); picture(`${cutName}-mid-${a}`); }
    picture('cloud-1'); picture('cloud-2');
  }

  const px = x => x0 + x * s;
  const py = y => stageH - band - (GROUND - y) * s;

  /** The same view at two ages: the older one fades in over the younger. */
  function land(kind, list, y, h, pan) {
    const [i, t] = between(list, age);
    const a = picture(`${cutName}-${kind}-${list[i]}`);
    const b = picture(`${cutName}-${kind}-${list[i + 1]}`);
    const put = (p, alpha) => { ctx.globalAlpha = alpha; ctx.drawImage(p, x0 + pan, py(y * H), cut.width * s, h * H * s); };
    if (a) put(a, 1);
    // The far skyline has other buildings by day, so it changes over quickly.
    const k = kind === 'far' ? smooth(clamp((t - 0.38) / 0.24, 0, 1)) : t;
    if (b && k > 0) put(b, a ? k : 1);
    ctx.globalAlpha = 1;
  }

  /** What stands beside the tree changes with the stage of life, so it swaps quickly rather than ghosting. */
  function near(pan) {
    const [i, t] = between(AGES, age);
    const a = picture(`${cutName}-near-${AGES[i]}`);
    const b = picture(`${cutName}-near-${AGES[i + 1]}`);
    const k = smooth(clamp((t - 0.35) / 0.3, 0, 1));
    const put = (p, alpha) => { ctx.globalAlpha = alpha; ctx.drawImage(p, x0 + pan, py(0.4 * H), cut.width * s, 0.62 * H * s); };
    if (a) put(a, 1);
    if (b && k > 0) put(b, a ? k : 1);
    ctx.globalAlpha = 1;
  }

  /** The tree, scaled from its foot so it grows from one picture into the next. */
  function tree(pan, light, sway) {
    const [i, t] = between(AGES, age);
    const foot = { x: px(cut.heart) + pan, y: py(GROUND + 1) };
    const put = (at, alpha) => {
      const p = picture(`${cutName}-tree-${at}`);
      if (!p || alpha <= 0) return;
      const [l, top, r, bottom] = cut.trees[at];
      const d = cut.density;
      const grow = light.tree / LIGHT[AGES.indexOf(at)][8];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(foot.x, foot.y);
      ctx.transform(grow * s, 0, sway * grow * s, grow * s, 0, 0);
      ctx.drawImage(p, l / d - cut.heart, 0.4 * H + top / d - GROUND - 1, (r - l) / d, (bottom - top) / d);
      ctx.restore();
    };
    // The first holds until the second is nearly solid, so the crown never thins between them.
    put(AGES[i], 1 - smooth(clamp((t - 0.55) / 0.45, 0, 1)));
    put(AGES[i + 1], smooth(clamp(t / 0.6, 0, 1)));
  }

  function sky(light) {
    const foot = stageH - band;
    const g = ctx.createLinearGradient(0, 0, 0, foot);
    g.addColorStop(0, css(light.top));
    g.addColorStop(0.6, css(light.middle));
    g.addColorStop(1, css(light.low));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, stageH);

    const x = W * (cutName === 'phone' ? 0.24 : 0.47);
    if (light.night > 0) {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 120; i++) {
        const twinkle = i % 5 ? 0.55 : 0.55 + 0.45 * Math.sin(clock * 1.6 + i);
        ctx.globalAlpha = light.night * twinkle * (0.35 + hash(i) * 0.6);
        const r = i % 9 ? 0.8 : 1.5;
        ctx.beginPath();
        ctx.arc(hash(i + 200) * W, hash(i + 400) * foot * 0.62, r, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const orb = (y, r, alpha, moon) => {
      if (alpha <= 0) return;
      const bloom = r * (moon ? 8 : 9 + 3 * light.sunY);
      const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, bloom);
      const c = moon ? light.sun : light.glow;
      glow.addColorStop(0, css(c, 0.62 * alpha));
      glow.addColorStop(0.25, css(c, 0.2 * alpha));
      glow.addColorStop(1, css(c, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(x - bloom, y - bloom, bloom * 2, bloom * 2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = moon ? '#EFE7DA' : '#FFFAEA';
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      if (moon) {
        ctx.fillStyle = 'rgba(120,120,150,.22)';
        for (const [mx, my, mr] of [[-0.3, -0.2, 0.28], [0.32, 0.05, 0.2], [-0.12, 0.42, 0.18]]) { ctx.beginPath(); ctx.arc(x + mx * r, y + my * r, mr * r, 0, 7); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    };
    // The sun goes down behind the city before the moon is up.
    orb(py(H * (0.12 + 0.56 * light.sunY)) + light.night * 90 * s, 16 * s * 0.8, 1 - light.night, false);
    orb(lerp(foot * 0.6, foot * 0.24, light.night), 13 * s * 0.8, light.night, true);
  }

  /** Nothing drifts behind the headline while it is up. */
  const clear = x => 1 - hush * (1 - clamp((x - (cutName === 'phone' ? W : Math.max(W * 0.5, 720))) / 80, 0, 1));

  function clouds(light) {
    const dim = lerp(0.9, 0.28, light.night);
    [[1, 0.2, 1.15, 0.0045, 0.12], [2, 0.33, 0.8, 0.003, 0.62], [2, 0.12, 0.6, 0.002, 0.9]].forEach(([n, y, size, speed, from]) => {
      const p = picture(`cloud-${n}`);
      if (!p) return;
      const w = 144 * s * size, h = 68 * s * size;
      const x = ((from + clock * speed + age * 0.006) % 1) * (W + w * 2) - w * 1.5;
      ctx.globalAlpha = dim * clear(x);
      ctx.drawImage(p, x, (stageH - band) * y, w, h);
    });
    ctx.globalAlpha = 1;
  }

  function birds(light) {
    const alpha = 1 - clamp(light.night * 3, 0, 1);
    if (alpha <= 0) return;
    ctx.strokeStyle = css([28, 52, 48], alpha * 0.8);
    ctx.lineWidth = 1.2 * s;
    ctx.lineCap = 'round';
    const lead = ((0.3 + clock * 0.014 + age * 0.013) % 1) * (W + 160) - 80;
    for (let i = 0; i < 4; i++) {
      const x = lead - i * 15 * s - hash(i) * 8 * s;
      const y = (stageH - band) * 0.4 + (hash(i + 9) - 0.5) * 34 * s;
      ctx.globalAlpha = clear(x);
      const flap = 2.2 + Math.sin(clock * 6 + i * 1.7) * 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 5 * s, y - flap * s);
      ctx.quadraticCurveTo(x - 1.5 * s, y - flap * 0.7 * s, x, y);
      ctx.quadraticCurveTo(x + 1.5 * s, y - flap * 0.7 * s, x + 5 * s, y - flap * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** The swing's seat, while there is a playground. */
  function swing(pan) {
    const alpha = 1 - clamp((age - 10.6) / 2, 0, 1);
    if (alpha <= 0) return;
    const x = px(cut.heart - 0.3 * H) + pan, top = py(GROUND + 1 - 43), len = 34 * s;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, top);
    ctx.rotate(Math.sin(clock * 1.9) * 0.16);
    ctx.strokeStyle = '#8C7C74'; ctx.lineWidth = 1.1 * s;
    ctx.beginPath(); ctx.moveTo(-6 * s, 0); ctx.lineTo(-6 * s, len); ctx.moveTo(6 * s, 0); ctx.lineTo(6 * s, len); ctx.stroke();
    ctx.fillStyle = '#34505A'; ctx.fillRect(-8.5 * s, len - s, 17 * s, 2.8 * s);
    ctx.restore();
  }

  function kite(pan) {
    const alpha = clamp((age - 11) / 2, 0, 1) * (1 - clamp((age - 20) / 2.5, 0, 1));
    if (alpha <= 0) return;
    const bob = Math.sin(clock * 1.3);
    const x = px(cut.heart - 74) + pan + bob * 5 * s, y = py(H * 0.33) + Math.cos(clock * 1.1) * 5 * s;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 0.8 * s;
    ctx.beginPath(); ctx.moveTo(px(cut.heart - 40) + pan, py(GROUND)); ctx.quadraticCurveTo(x + 14 * s, py(GROUND - 60), x + 2 * s, y + 8 * s); ctx.stroke();
    ctx.translate(x, y); ctx.rotate(0.3 + bob * 0.08); ctx.scale(s * 1.1, s * 1.1);
    const face = (points, colour) => { ctx.fillStyle = colour; ctx.beginPath(); points.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.fill(); };
    ctx.beginPath(); ctx.moveTo(0, 17);
    for (let i = 1; i <= 12; i++) ctx.lineTo(Math.sin(i * 0.9 + clock * 3) * 3.4, 17 + i * 2.8);
    ctx.lineWidth = 0.9; ctx.stroke();
    face([[0, -14], [-11, -2], [0, -2]], '#D97F62'); face([[-11, -2], [0, -2], [0, 17]], '#FAD79A');
    face([[0, -14], [11, -2], [0, -2]], '#E8BD74'); face([[11, -2], [0, -2], [0, 17]], '#B8493A');
    ctx.restore();
  }

  /** Blossom while the tree is young; leaves in the last years it has any. */
  function falling(pan, light) {
    const petals = 1 - clamp((age - 10) / 4, 0, 1);
    const leaves = clamp((age - 60) / 5, 0, 1) * (1 - clamp((age - 84) / 5, 0, 1));
    const alpha = Math.max(petals, leaves);
    if (alpha <= 0) return;
    const colours = petals > 0 ? ['#F2B4C4'] : ['#D19A3E', '#C98A36', '#DDB04E', '#BE7A34'];
    const height = H * 0.45 * light.tree, n = petals > 0 ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const p = (clock * 0.075 + i / n + hash(i) * 0.2) % 1;
      const x = cut.heart + (hash(i * 11) - 0.5) * height * 0.9 - p * 40 + Math.sin(p * 14 + i) * 7;
      const y = lerp(GROUND - height * (0.4 + hash(i * 17) * 0.4), GROUND + 4, p);
      ctx.save();
      ctx.globalAlpha = alpha * Math.min(1, p * 8, (1 - p) * 6);
      ctx.translate(px(x) + pan, py(y));
      ctx.rotate(p * 9 + i); ctx.scale(s, s * (0.4 + Math.abs(Math.sin(p * 11)) * 0.6));
      ctx.fillStyle = colours[i % colours.length];
      ctx.beginPath(); ctx.ellipse(0, 0, petals > 0 ? 1.7 : 2.8, petals > 0 ? 0.9 : 1.4, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
  }

  function draw() {
    const light = lightAt(age);
    const drift = (age / 90 - 0.5) * -1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sky(light);
    clouds(light);
    land('far', LAND_AGES, 0.28, 0.52, drift * 8);
    birds(light);
    land('mid', LAND_AGES, 0.24, 0.7, drift * 18);
    const pan = drift * 40;
    swing(pan); kite(pan);
    near(pan);
    tree(pan, light, Math.sin(clock * 0.9) * 0.006);
    falling(pan, light);
    // The bank runs down into the page.
    const edge = stageH - band;
    const fade = ctx.createLinearGradient(0, edge - 2 * s, 0, edge + 30 * s);
    fade.addColorStop(0, 'rgba(10,26,18,0)');
    fade.addColorStop(1, INK);
    ctx.fillStyle = fade; ctx.fillRect(0, edge - 2 * s, W, 32 * s + 1);
    ctx.fillStyle = INK; ctx.fillRect(0, edge + 30 * s, W, stageH);
  }

  return {
    resize, draw, preload,
    set age(v) { age = clamp(v, 1, 90); preload(age); },
    get age() { return age; },
    /** How much of the headline is showing, 0 to 1. */
    set hush(v) { hush = v; },
    set clock(v) { clock = v; },
    set onChange(f) { changed = f; },
    /** Whether the pictures for this age are all here. */
    get ready() {
      const [i] = between(AGES, age); const [k] = between(LAND_AGES, age);
      return ['tree', 'near'].every(n => picture(`${cutName}-${n}-${AGES[i]}`)) && ['far', 'mid'].every(n => picture(`${cutName}-${n}-${LAND_AGES[k]}`));
    },
  };
}
