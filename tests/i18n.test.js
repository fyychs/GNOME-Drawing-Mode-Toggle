// S17, S18: every string people read has its German translation, and po/de.po holds nothing the code no longer uses.
// The strings are read the way xgettext reads them (whole calls of _() and the schema's texts), so a missing or stale
// translation fails here before a build. `make po` brings po/de.po up to date after a string changes.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const SOURCES = [
  'extension.js',
  'prefs.js',
  ...['drawing', 'shortcut'].flatMap((dir) =>
    readdirSync(new URL(dir, root))
      .filter((name) => name.endsWith('.js'))
      .map((name) => `${dir}/${name}`)
  ),
];
const SCHEMA = 'schemas/org.gnome.shell.extensions.drawing-mode-toggle.gschema.xml';

const unescape = (text) => text.replace(/\\(.)/g, '$1');

function sourceStrings() {
  const strings = new Set();
  for (const file of SOURCES) {
    for (const match of read(file).matchAll(/\b_\(\s*'((?:[^'\\]|\\.)*)'\s*\)/g)) strings.add(unescape(match[1]));
  }
  for (const match of read(SCHEMA).matchAll(/<(?:summary|description)>([^<]*)<\//g)) strings.add(match[1]);
  return strings;
}

function catalog() {
  const entries = new Map();
  for (const block of read('po/de.po').split(/\n\n+/)) {
    const id = block.match(/^msgid "(.*)"$/m);
    const str = block.match(/^msgstr "(.*)"$/m);
    if (!id || id[1] === '') continue;
    entries.set(unescape(id[1]), { text: unescape(str?.[1] ?? ''), fuzzy: /^#,.*fuzzy/m.test(block), obsolete: block.startsWith('#~') });
  }
  return entries;
}

const placeholders = (text) => (text.match(/%[sd]|%\d\$[sd]/g) ?? []).sort().join(' ');

describe('German translations', () => {
  const strings = sourceStrings();
  const german = catalog();

  it('finds the strings in the code', () => {
    assert.ok(strings.size >= 20, `only ${strings.size} strings found`);
  });

  it('translates every string people read', () => {
    const missing = [...strings].filter((text) => !german.get(text)?.text || german.get(text).fuzzy);
    assert.deepEqual(missing, [], 'run make po and translate these in po/de.po');
  });

  it('keeps no translation the code no longer uses', () => {
    const stale = [...german.keys()].filter((text) => !strings.has(text) || german.get(text).obsolete);
    assert.deepEqual(stale, [], 'run make po');
  });

  it('keeps the placeholders of every string', () => {
    for (const [text, { text: translation }] of german) assert.equal(placeholders(translation), placeholders(text), text);
  });

  it('addresses people with du, not Sie', () => {
    for (const { text } of german.values()) assert.doesNotMatch(text, /(^|[.;] )(Sie|Ihr|Ihre)\b|\b(Ihnen|Ihrem|Ihren)\b/, text);
  });
});

describe('Text in code', () => {
  it('passes every _() a single literal string, which xgettext can read', () => {
    for (const file of SOURCES) {
      for (const match of read(file).matchAll(/\b_\(\s*([^)]{0,1})/g)) assert.equal(match[1], "'", `${file}: _() without a literal string`);
    }
  });
});
