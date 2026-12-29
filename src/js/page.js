import { createLife } from './life.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');

/* ---- One life, by scrolling ------------------------------------------------ */
function life() {
  const section = document.querySelector('[data-life]');
  if (!section || still.matches) return;
  const stage = section.querySelector('.stage');
  const canvas = section.querySelector('canvas');
  const band = section.querySelector('.band');
  const lines = [...section.querySelectorAll('[data-age]')];
  const ages = lines.map(l => +l.dataset.age);
  const hero = section.querySelector('.hero');
  const number = section.querySelector('[data-years]');
  const slider = section.querySelector('input[type=range]');
  const scene = createLife(canvas, section.dataset.art);
  section.classList.add('is-live');

  let target = 1, shown = 1, current = -1, visible = true, frame = 0, last = 0, clock = 0, drawnAt = 0, dirty = true;
  let through = 0, length = 0;

  const measure = () => {
    scene.resize(band.offsetHeight);
    // Turned or resized part way through a life: stay at the same age.
    if (length && length !== section.offsetHeight && through > 0 && through < 1) scrollTo({ top: section.offsetTop + room() * through, behavior: 'instant' });
    length = section.offsetHeight;
    read();
    // Resizing empties the canvas, so fill it before the next frame shows.
    scene.draw();
    dirty = true;
  };
  const room = () => section.offsetHeight - stage.offsetHeight;
  // The first stretch of scrolling lets the headline go before the years start.
  const LEAD = 0.05, TAIL = 0.04;
  const ageAt = p => 1 + 89 * Math.max(0, Math.min(1, (p - LEAD) / (1 - LEAD - TAIL)));
  const scrollFor = age => section.offsetTop + room() * (LEAD + (1 - LEAD - TAIL) * (age - 1) / 89);

  function read() {
    const p = Math.max(0, Math.min(1, (scrollY - section.offsetTop) / room()));
    through = p;
    target = ageAt(p);
    const lead = Math.min(1, p / LEAD);
    section.style.setProperty('--lead', lead.toFixed(3));
    // Gone, so not in the way of a tap or a Tab.
    hero.inert = lead > 0.7;
    // The slider follows the page itself; the picture eases after it.
    const years = Math.round(target);
    slider.value = years;
    slider.setAttribute('aria-valuetext', `Age ${years}`);
    slider.style.setProperty('--at', (years - 1) / 89);
    scene.hush = 1 - lead;
    wake();
  }

  function tell(age) {
    const years = Math.round(age);
    if (number.textContent !== String(years)) {
      number.textContent = years;
    }
    let i = 0;
    // A line takes over halfway between its age and the one before.
    while (i < ages.length - 1 && age >= (ages[i] + ages[i + 1]) / 2) i++;
    if (i === current) return;
    current = i;
    lines.forEach((l, k) => l.classList.toggle('is-now', k === i));
  }

  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    const gap = target - shown;
    shown = Math.abs(gap) < 0.02 ? target : shown + gap * (1 - Math.exp(-dt * 9));
    // Scrolling draws every frame; a page at rest needs only thirty a second.
    if (dirty || gap || now - drawnAt > 31) {
      scene.age = shown; scene.clock = clock;
      scene.draw(); tell(shown);
      drawnAt = now; dirty = false;
      if (!section.classList.contains('is-drawn') && scene.ready) section.classList.add('is-drawn');
    }
    wake();
  }
  function wake() { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick); }

  scene.onChange = () => { dirty = true; wake(); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(stage);
  new ResizeObserver(measure).observe(stage);
  addEventListener('scroll', read, { passive: true });
  document.addEventListener('visibilitychange', wake);
  slider.addEventListener('input', () => scrollTo({ top: scrollFor(+slider.value), behavior: 'instant' }));
  measure(); shown = target; scene.age = shown;
}

/* ---- Decisions from the game ---------------------------------------------- */
function choices() {
  const root = document.querySelector('[data-choices]');
  if (!root) return;
  root.classList.add('is-live');
  const items = [...root.querySelectorAll('.dilemma')];
  const show = (i, focus) => {
    items.forEach((d, k) => { d.hidden = k !== i; });
    // Coming round again, the question is open again.
    items[i].querySelectorAll('.option').forEach(o => {
      o.classList.remove('is-taken');
      o.querySelector('button').setAttribute('aria-expanded', 'false');
      o.querySelector('.outcome').hidden = true;
    });
    items[i].querySelector('.next').hidden = true;
    if (focus) items[i].querySelector('h3').focus();
  };
  items.forEach((item, i) => {
    const options = [...item.querySelectorAll('.option')];
    const next = item.querySelector('.next');
    options.forEach(option => {
      const button = option.querySelector('button');
      button.addEventListener('click', () => {
        options.forEach(o => {
          const on = o === option;
          o.classList.toggle('is-taken', on);
          o.querySelector('button').setAttribute('aria-expanded', on);
          o.querySelector('.outcome').hidden = !on;
        });
        next.hidden = false;
      });
      button.setAttribute('aria-expanded', 'false');
      option.querySelector('.outcome').hidden = true;
    });
    next.hidden = true;
    next.addEventListener('click', () => show((i + 1) % items.length, true));
  });
  show(0);
}

/* ---- Places: a picture and the list that changes it ------------------------ */
function places() {
  const root = document.querySelector('[data-places]');
  if (!root) return;
  root.classList.add('is-live');
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  const pick = (i, focus) => {
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
    panels.forEach((p, k) => { p.classList.toggle('is-now', k === i); p.inert = k !== i; });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', e => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      const to = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : step ? (i + step + tabs.length) % tabs.length : -1;
      if (to < 0) return;
      e.preventDefault(); pick(to, true);
    });
  });
  pick(0);
}

/* ---- Copy an address, for anyone without a mail app ------------------------ */
function copy() {
  document.querySelectorAll('[data-copy]').forEach(b => {
    b.hidden = false;
    b.addEventListener('click', async () => {
      const said = b.textContent;
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Address copied'; } catch { b.textContent = 'Couldn’t copy. Select it instead.'; }
      setTimeout(() => { b.textContent = said; }, 2400);
    });
  });
}

life(); choices(); places(); copy();
