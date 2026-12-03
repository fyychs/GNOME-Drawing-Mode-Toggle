// S4: the version has one source, metadata.json's version-name, in MAJOR.MINOR.PATCH. The integer "version" is
// extensions.gnome.org's: its review guidelines mark the key deprecated, set for the site's internal use.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));

it('metadata.json holds the version as MAJOR.MINOR.PATCH', () => {
  assert.match(read('metadata.json')['version-name'], /^\d+\.\d+\.\d+$/);
});

it('metadata.json has no integer version, which extensions.gnome.org sets itself', () => {
  assert.equal(read('metadata.json').version, undefined);
});

it('package.json holds no second version', () => {
  assert.equal(read('package.json').version, undefined);
});
