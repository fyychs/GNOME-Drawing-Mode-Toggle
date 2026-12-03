// Drawing mode's decisions about cursor themes: what it saves, what it sets and what it brings back.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FALLBACK_THEME, TRANSPARENT_THEME, isDrawingMode, themeToRemember, themeToRestore, toggle } from '../../drawing/cursorTheme.js';

describe('isDrawingMode', () => {
  it('is on only while the transparent theme is set', () => {
    assert.equal(isDrawingMode(TRANSPARENT_THEME), true);
    assert.equal(isDrawingMode('Bibata-Modern-Ice'), false);
    assert.equal(isDrawingMode(''), false);
  });
});

describe('themeToRemember', () => {
  it('remembers the theme the person chose', () => {
    assert.equal(themeToRemember('Bibata-Modern-Ice'), 'Bibata-Modern-Ice');
  });

  it('remembers nothing for the transparent theme or an empty value', () => {
    assert.equal(themeToRemember(TRANSPARENT_THEME), null);
    assert.equal(themeToRemember(''), null);
  });
});

describe('themeToRestore', () => {
  it('brings back the saved theme first', () => {
    assert.equal(themeToRestore('Bibata-Modern-Ice', 'Adwaita'), 'Bibata-Modern-Ice');
  });

  it('falls back to the desktop default when nothing usable was saved', () => {
    assert.equal(themeToRestore('', 'Yaru'), 'Yaru');
    assert.equal(themeToRestore(TRANSPARENT_THEME, 'Yaru'), 'Yaru');
  });

  it('ends at Adwaita when the default is transparent or missing, so drawing mode can always end', () => {
    assert.equal(themeToRestore(TRANSPARENT_THEME, TRANSPARENT_THEME), FALLBACK_THEME);
    assert.equal(themeToRestore('', null), FALLBACK_THEME);
  });
});

describe('toggle', () => {
  const base = { saved: 'Adwaita', systemDefault: 'Adwaita', transparentInstalled: true };

  it('turns drawing mode on: saves the current theme and sets the transparent one', () => {
    assert.deepEqual(toggle({ ...base, current: 'Bibata-Modern-Ice' }), {
      kind: 'switch',
      theme: TRANSPARENT_THEME,
      save: 'Bibata-Modern-Ice',
    });
  });

  it('turns drawing mode off: restores the saved theme and saves nothing', () => {
    assert.deepEqual(toggle({ ...base, current: TRANSPARENT_THEME, saved: 'Bibata-Modern-Ice' }), {
      kind: 'switch',
      theme: 'Bibata-Modern-Ice',
      save: null,
    });
  });

  it('refuses to turn on without the transparent theme, instead of setting a theme that does not exist', () => {
    assert.deepEqual(toggle({ ...base, current: 'Adwaita', transparentInstalled: false }), { kind: 'transparent-missing' });
  });

  it('still turns off without the transparent theme on disk', () => {
    assert.equal(toggle({ ...base, current: TRANSPARENT_THEME, transparentInstalled: false }).theme, 'Adwaita');
  });

  it('comes back to the start after two presses, whatever was saved before', () => {
    for (const start of ['Adwaita', 'Bibata-Modern-Ice', 'Yaru']) {
      const on = toggle({ ...base, current: start, saved: 'Something-Old' });
      const off = toggle({ ...base, current: on.theme, saved: on.save });
      assert.equal(off.theme, start);
    }
  });
});
