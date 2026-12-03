// Every issue the public documents cite is one of a short list, with its title as the tracker shows it, so a wrong
// citation cannot come back unnoticed: up to 1.0.4 the README and ADR 0008 cited two issue numbers that belonged to
// unrelated bugs, a crash and a frozen PDF viewer. A new citation needs its issue read on the tracker and added below.
// The test uses no network; the titles were read when they were added.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';

const ROOT = new URL('../../', import.meta.url);

/** The issues the documents may cite, with the title read on the tracker (2026-12-03). */
const KNOWN_ISSUES = {
  'https://issues.chromium.org/issues/447172706': 'Cursor not hidden despite CSS "cursor: none;" when a stylus is being used.',
};

const DOCUMENTS = [
  'README.md',
  'docs/CODE_TOUR.md',
  'docs/CHANGELOG.md',
  ...readdirSync(new URL('docs/adr/', ROOT)).map((name) => `docs/adr/${name}`),
];

// Links into the trackers this project's subject lives on, and citations written as text ("Chromium issue 123").
const ISSUE_URL =
  /https?:\/\/(?:issues\.chromium\.org\/issues\/\d+|bugs\.chromium\.org\/\S*?id=\d+|crbug\.com\/\d+|github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+|gitlab\.gnome\.org\/\S+?\/-\/issues\/\d+)/g;
const ISSUE_TEXT = /\b(Chromium|Electron|Mutter) issue #?(\d+)/g;
const TEXT_URL = {
  Chromium: (n) => `https://issues.chromium.org/issues/${n}`,
  Electron: (n) => `https://github.com/electron/electron/issues/${n}`,
  Mutter: (n) => `https://gitlab.gnome.org/GNOME/mutter/-/issues/${n}`,
};

/** Every issue a text cites, as a URL, whether it links it or names it. */
function citedIssues(text) {
  const links = [...text.matchAll(ISSUE_URL)].map((match) => match[0]);
  const named = [...text.matchAll(ISSUE_TEXT)].map(([, tracker, number]) => TEXT_URL[tracker](number));
  return [...new Set([...links, ...named])];
}

function citationsOf(path) {
  return citedIssues(readFileSync(new URL(path, ROOT), 'utf8')).map((url) => ({ path, url }));
}

describe('cited issues', () => {
  it('finds links and citations written as text', () => {
    const text =
      'Chromium shows it ([Chromium issue 1](https://issues.chromium.org/issues/1), ' +
      '[Electron issue 2](https://github.com/electron/electron/issues/2)); see also Mutter issue 3 and crbug.com.';
    assert.deepEqual(citedIssues(text), [
      'https://issues.chromium.org/issues/1',
      'https://github.com/electron/electron/issues/2',
      'https://gitlab.gnome.org/GNOME/mutter/-/issues/3',
    ]);
  });

  it('every issue the public documents cite is a known one', () => {
    const unknown = DOCUMENTS.flatMap(citationsOf).filter(({ url }) => !(url in KNOWN_ISSUES));
    assert.deepEqual(unknown, [], 'read the issue on its tracker and add it with its title to KNOWN_ISSUES');
  });

  it('every known issue is still cited, so the list stays short', () => {
    const cited = new Set(DOCUMENTS.flatMap(citationsOf).map(({ url }) => url));
    assert.deepEqual(
      Object.keys(KNOWN_ISSUES).filter((url) => !cited.has(url)),
      []
    );
  });
});
