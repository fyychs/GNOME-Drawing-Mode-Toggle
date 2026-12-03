// The rules for recording the drawing mode shortcut, checked with GDK's real key values (X keysyms, gdkkeysyms.h).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isAcceptedBinding, recordingAction } from '../../shortcut/accelerator.js';

const SHIFT = 1 << 0;
const CONTROL = 1 << 2;
const ALT = 1 << 3;
const SUPER = 1 << 26;

const KEYS = {
  SHIFT_MASK: SHIFT,
  Escape: 0xff1b,
  BackSpace: 0xff08,
  Tab: 0xff09,
  A: 0x41,
  Z: 0x5a,
  a: 0x61,
  z: 0x7a,
  zero: 0x30,
  nine: 0x39,
  forbiddenWithShift: [0xff50, 0xff51, 0xff52, 0xff53, 0xff54, 0xff55, 0xff56, 0xff57, 0xff09, 0xff8d, 0xff0d, 0xff7e],
};
const SPACE = 0x20;
const F10 = 0xffc7;
const HOME = 0xff50;
const KEYCODE = 40;

// Stands in for Gtk.accelerator_valid, which refuses only modifier keys pressed alone in these tests.
const gtkValid = (keyval) => keyval < 0xffe1 || keyval > 0xffee;

const press = (keyval, mask) => ({ keyval, keycode: KEYCODE, mask });

describe('recordingAction', () => {
  it('cancels on Esc and clears on Backspace, both without modifiers', () => {
    assert.equal(recordingAction(press(KEYS.Escape, 0), KEYS, gtkValid), 'cancel');
    assert.equal(recordingAction(press(KEYS.BackSpace, 0), KEYS, gtkValid), 'clear');
  });

  it('sets the default shortcut Ctrl+Alt+D and others with a modifier', () => {
    assert.equal(recordingAction(press(0x64, CONTROL | ALT), KEYS, gtkValid), 'set');
    assert.equal(recordingAction(press(F10, SUPER), KEYS, gtkValid), 'set');
    assert.equal(recordingAction(press(KEYS.BackSpace, CONTROL), KEYS, gtkValid), 'set');
  });

  it('ignores a key without a modifier, which would steal typing', () => {
    assert.equal(recordingAction(press(0x64, 0), KEYS, gtkValid), 'ignore');
    assert.equal(recordingAction(press(F10, 0), KEYS, gtkValid), 'ignore');
  });

  it('ignores what GTK refuses, unless it is Tab with a modifier', () => {
    const refuseAll = () => false;
    assert.equal(recordingAction(press(0x64, CONTROL), KEYS, refuseAll), 'ignore');
    assert.equal(recordingAction(press(KEYS.Tab, CONTROL), KEYS, refuseAll), 'set');
  });
});

describe('isAcceptedBinding', () => {
  it('refuses Shift alone with every letter and digit', () => {
    const letters = [];
    for (let k = KEYS.A; k <= KEYS.Z; k++) letters.push(k);
    for (let k = KEYS.a; k <= KEYS.z; k++) letters.push(k);
    for (let k = KEYS.zero; k <= KEYS.nine; k++) letters.push(k);
    for (const keyval of letters) assert.equal(isAcceptedBinding(press(keyval, SHIFT), KEYS), false, `keyval ${keyval}`);
  });

  it('refuses Shift alone with navigation keys, Tab and Enter', () => {
    for (const keyval of KEYS.forbiddenWithShift) assert.equal(isAcceptedBinding(press(keyval, SHIFT), KEYS), false);
  });

  it('accepts Shift with Space, a function key, or with a second modifier', () => {
    assert.equal(isAcceptedBinding(press(SPACE, SHIFT), KEYS), true);
    assert.equal(isAcceptedBinding(press(F10, SHIFT), KEYS), true);
    assert.equal(isAcceptedBinding(press(0x64, SHIFT | CONTROL), KEYS), true);
    assert.equal(isAcceptedBinding(press(HOME, SHIFT | SUPER), KEYS), true);
  });

  it('accepts Shift with a letter when the key has no keycode, as GNOME Settings does', () => {
    assert.equal(isAcceptedBinding({ keyval: 0x64, keycode: 0, mask: SHIFT }, KEYS), true);
  });
});
