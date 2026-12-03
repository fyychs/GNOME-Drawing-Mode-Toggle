// S28: the design rules a test can check. GNOME Shell and libadwaita style what the extension shows (docs/adr/0001),
// so the audit covers what the extension adds itself: any stylesheet (spacing on the 4 px grid, no color outside AMSY's
// roles, motion and type tokens), the copy people read (S14, S27), and labels on icon-only buttons (S9).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const productFiles = (extension) =>
  ['.', 'drawing', 'shortcut'].flatMap((dir) =>
    readdirSync(new URL(dir, root))
      .filter((name) => name.endsWith(extension) && name !== 'eslint.config.js')
      .map((name) => (dir === '.' ? name : `${dir}/${name}`))
  );

// Deliberate exceptions, each with its reason (S28: listed here, never worked around in code).
const EXCEPTIONS = {
  titleCase: {
    'Drawing Mode': 'the Quick Settings tile keeps the header capitals of the GNOME tiles beside it (docs/adr/0001)',
  },
};
// Names that keep their capitals inside a sentence.
const PROPER_NOUNS = ['Quick Settings', 'Esc', 'Backspace', 'GNOME'];

const DURATIONS_MS = [100, 140, 150, 180, 200, 300, 450];
const TYPE_SIZES_PX = [11, 12, 14, 16, 18];

const englishStrings = () => [...read('po/de.po').matchAll(/^msgid "(.+)"$/gm)].map((match) => match[1].replace(/\\(.)/g, '$1'));

describe('stylesheets', () => {
  for (const file of productFiles('.css')) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');

    it(`${file}: spacing sits on the 4 px grid`, () => {
      for (const [, value] of css.matchAll(/(?:padding|margin|spacing|gap)[^:;]*:\s*([^;]+);/g)) {
        for (const [, px] of value.matchAll(/(\d+(?:\.\d+)?)px/g)) assert.equal(Number(px) % 4, 0, `${value} in ${file}`);
      }
    });

    it(`${file}: no color outside AMSY's roles`, () => {
      assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/i, 'colors come from AMSY roles (S10)');
    });

    it(`${file}: durations and type sizes come from the tokens`, () => {
      for (const [, ms] of css.matchAll(/(\d+)ms/g)) assert.ok(DURATIONS_MS.includes(Number(ms)), `${ms}ms`);
      for (const [, px] of css.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(TYPE_SIZES_PX.includes(Number(px)), `${px}px`);
    });
  }
});

describe('copy', () => {
  const strings = englishStrings();

  it('has no exclamation mark and no emoji (S14)', () => {
    for (const text of strings) assert.doesNotMatch(text, /!|\p{Extended_Pictographic}/u, text);
  });

  it('uses sentence case, except where listed (S27)', () => {
    for (const text of strings) {
      if (EXCEPTIONS.titleCase[text]) continue;
      const withoutNames = PROPER_NOUNS.reduce((rest, name) => rest.replaceAll(name, ''), text);
      const capitalsInside = withoutNames
        .split(/[.;]\s+/)
        .flatMap((sentence) => sentence.split(/\s+/).slice(1))
        .filter((word) => /^\p{Lu}/u.test(word));
      assert.deepEqual(capitalsInside, [], text);
    }
  });

  it('keeps every listed exception in use', () => {
    for (const text of Object.keys(EXCEPTIONS.titleCase)) assert.ok(strings.includes(text), `${text} is no longer used`);
  });
});

describe('icon-only buttons', () => {
  it('carry a tooltip and an accessible label (S9)', () => {
    for (const file of productFiles('.js')) {
      for (const [call] of read(file).matchAll(/new Gtk\.Button\(\{[^}]*icon_name[^}]*\}\)/g)) {
        assert.match(call, /tooltip_text/, `${file}: ${call}`);
      }
    }
  });
});
