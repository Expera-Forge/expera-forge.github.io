/**
 * Draws the site's pictures with the game's own painters, headlessly.
 * Needs the game's repo beside this one, with its node_modules installed.
 *
 *   node tools/render-art.js life wide      the ageing view, in layers
 *   node tools/render-art.js life phone     the same, cut for a phone
 *   node tools/render-art.js people         one person's portrait through life
 *   node tools/render-art.js cloud
 *   node tools/render-art.js place high     one scene (see PLACES)
 *
 * Each run is on its own, so run them side by side. Writes PNGs to art-src/
 * (not committed); tools/encode_art.py makes the WebPs the site uses.
 */
const fs = require('fs');
const path = require('path');
const game = process.env.LIFETIMES || path.join(__dirname, '..', '..', 'Lifetimes');
process.chdir(game);
const React = require(path.join(game, 'node_modules/react'));
const { loadSkia, reanimated, root, screen } = require(path.join(game, 'scripts/lib/skia-preview'));
const out = path.join(__dirname, '..', 'art-src');
const [what, which] = process.argv.slice(2);
const from = f => require(path.join(root, f));

const AGES = [1, 8, 16, 24, 34, 46, 57, 66, 76, 90];
const H = 340;
/** The same view cut two ways. heartX is where the tree stands, in points. */
const CUTS = {
  wide: { width: 1240, heartX: 800, density: 2 },
  phone: { width: 460, heartX: 300, density: 2.4 },
};

/** Scenes for the page, each as the game draws it for that life. */
const you = { build: 'adult', skin: '#C98F6B', hair: '#2A2224', wear: 'long', top: '#B4574A', legs: '#3E4A66' };
const PLACES = {
  high: { age: 16 }, downtown: { age: 30 }, suburb: { age: 40, parked: ['scooter'] }, beach: { age: 34 },
  photowall: { age: 72, you: { ...you, hair: '#D8D4D0' }, photos: ['wedding', 'birth', 'loss'] },
  petroom: { age: 30, pets: [{ species: 'dog', breed: 'Beagle', stage: 'old' }, { species: 'cat', breed: 'Tabby', stage: 'adult' }] },
  familytree: { age: 34, you, family: [4, ['adult', 'child', 'toddler']], width: 1240, height: 560 },
};

async function main() {
  const { Skia, headless } = await loadSkia();
  fs.mkdirSync(out, { recursive: true });
  from('design-system/themeRuntime.ts').setPalette('present-day', 'dark');
  const save = (surface, name) => {
    surface.flush();
    fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(surface.makeImageSnapshot().encodeToBytes()));
  };

  if (what === 'life') {
    const { Brush } = from('components/scene/brush.ts');
    const S = from('design-system/scene.ts');
    const present = from('components/scene/paintPresent.ts');
    const park = from('components/scene/paintPark.ts');
    const { paintTreeForeground } = from('components/scene/TreeOfLife.tsx');
    const light = [];
    for (const [cut, { width, heartX, density }] of Object.entries(CUTS).filter(([name]) => name === which)) {
      for (const age of AGES) {
        const kit = {
          c: S.sceneColors(age, 'present-day'), era: 'present-day', stage: S.stageFor(age), age,
          tree: S.treeFor(age), prop: S.propFor(age), width, H, g: H * 0.88, shore: H * 0.765, k: 1.4,
          x0: 0, lw: width, seed: 11, sunX: width * 0.26, heartX,
        };
        const layer = (name, y, h, paint) => {
          const s = headless.makeOffscreenSurface(Math.ceil(width * density), Math.ceil(h * density));
          const canvas = s.getCanvas();
          canvas.clear(Skia.Color('#00000000'));
          canvas.scale(density, density);
          canvas.translate(0, -y);
          paint(new Brush(canvas));
          save(s, `${cut}-${name}-${age}`);
        };
        layer('far', H * 0.28, H * 0.52, b => present.paintFar(b, kit));
        layer('mid', H * 0.24, H * 0.7, b => present.paintMid(b, kit));
        // The near ground without its tree, and the tree alone, so it can grow.
        layer('near', H * 0.4, H * 0.62, b => { park.paintParkBehind(b, kit); park.paintParkFront(b, kit); });
        const { paintParkBehind, paintParkFront } = park;
        park.paintParkBehind = park.paintParkFront = () => {};
        layer('tree', H * 0.4, H * 0.62, b => paintTreeForeground(b, kit));
        Object.assign(park, { paintParkBehind, paintParkFront });
        if (cut === 'wide') light.push({ age, ...kit.c, height: kit.tree.height });
      }
    }
    if (light.length) fs.writeFileSync(path.join(out, 'light.json'), JSON.stringify(light, null, 1));
  }

  if (what === 'cloud') {
    const { Brush } = from('components/scene/brush.ts');
    const { paintCloud } = from('components/scene/nature.ts');
    const S = from('design-system/scene.ts');
    const kit = { c: S.sceneColors(34, 'present-day'), era: 'present-day', stage: S.stageFor(34), age: 34, seed: 11 };
    for (const i of [1, 2]) {
      const s = headless.makeOffscreenSurface(720, 340);
      const canvas = s.getCanvas();
      canvas.clear(Skia.Color('#00000000'));
      canvas.translate(360, 240);
      canvas.scale(5, 5);
      paintCloud(new Brush(canvas), kit, 20, 11 + i);
      save(s, `cloud-${i}`);
    }
  }

  if (what === 'people') {
    const { Brush } = from('components/scene/brush.ts');
    const { paintPerson } = from('components/people/paintPerson.ts');
    const { appearanceAt } = from('features/avatar/look.ts');
    const { generateRandomDNA } = from('features/simulation/genetics.ts');
    const { SeededRandom } = from('features/simulation/Random.ts');
    const rng = new SeededRandom(11);
    generateRandomDNA(rng, 'Female');
    generateRandomDNA(rng, 'Male');
    const dna = generateRandomDNA(rng, 'Female');
    for (const age of AGES) {
      const s = headless.makeOffscreenSurface(240, 240);
      const canvas = s.getCanvas();
      canvas.clear(Skia.Color('#00000000'));
      canvas.scale(2.4, 2.4);
      const b = new Brush(canvas);
      b.clip('M0 50 a50 50 0 1 1 100 0 a50 50 0 1 1 -100 0 Z', () => paintPerson(b, appearanceAt(dna, 'Female', age)));
      save(s, `face-${age}`);
    }
  }

  if (what === 'place') {
    const { person } = from('components/scene/places/cast.ts');
    const { PlaceScene } = from('components/scene/places/PlaceScene.tsx');
    const { age, parked = [], pets = [], photos = [], family, you: me, width = 760, height = 440 } = PLACES[which];
    const scale = 2;
    Object.assign(screen, { width, scale });
    reanimated.useSharedValue = initial => ({ value: initial });
    const props = {
      place: which, age, parked, pets, you: me, headerH: 0, height, scrollY: { value: 0 },
      photos: photos.map((of, i) => ({ of, who: me, other: person('adult', 4), ago: i * 7 })),
      family: family && {
        generation: family[0], away: false,
        forebears: Array.from({ length: family[0] - 1 }, (_, i) => person('adult', i + 2, { hair: '#DCD6CE' })),
        kin: family[1].map((build, i) => person(build, i + 3)),
      },
    };
    const s = headless.makeOffscreenSurface(width * scale, height * scale);
    const image = await headless.drawOffscreen(s, React.createElement(headless.Group, { transform: [{ scale }] }, React.createElement(PlaceScene, props)));
    fs.writeFileSync(path.join(out, `place-${which}.png`), Buffer.from(image.encodeToBytes()));
  }
}
main().catch(e => { console.error(e); process.exit(1); });
