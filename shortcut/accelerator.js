// Which key presses the preferences accept as the drawing mode shortcut. The rules follow GNOME Settings' shortcut
// editor (gnome-control-center, keyboard-shortcuts.c, is_valid_binding): a shortcut needs a modifier, and Shift alone
// with a letter, a digit or a navigation key would steal ordinary typing. Pure: the GTK side passes the key values in
// (shortcut/row.js), so Node's test runner checks the rules without GTK (tests/shortcut/accelerator.test.js).

/**
 * What a key press does while the shortcut row records.
 *
 * @param {{keyval: number, keycode: number, mask: number}} press the key and the modifiers held, Caps Lock removed
 * @param {Keys} keys GDK's key values and masks
 * @param {(keyval: number, mask: number) => boolean} isAcceleratorValid GTK's own check (Gtk.accelerator_valid)
 * @returns {'cancel' | 'clear' | 'set' | 'ignore'} Esc cancels, Backspace clears, a valid shortcut is set
 */
export function recordingAction(press, keys, isAcceleratorValid) {
  if (press.mask === 0 && press.keyval === keys.Escape) return 'cancel';
  if (press.mask === 0 && press.keyval === keys.BackSpace) return 'clear';
  if (!isAcceptedBinding(press, keys)) return 'ignore';
  if (!isAcceleratorValid(press.keyval, press.mask) && !(press.keyval === keys.Tab && press.mask !== 0)) return 'ignore';
  return 'set';
}

/**
 * GNOME Settings' rule: no shortcut without a modifier, and with Shift alone no letter, digit or navigation key. Shift
 * and Space stays allowed, as in GNOME Settings.
 */
export function isAcceptedBinding({ keyval, keycode, mask }, keys) {
  if (mask === 0) return false;
  if (mask !== keys.SHIFT_MASK || keycode === 0) return true;
  return !(isLetterOrDigit(keyval, keys) || keys.forbiddenWithShift.includes(keyval));
}

function isLetterOrDigit(keyval, keys) {
  return inRange(keyval, keys.A, keys.Z) || inRange(keyval, keys.a, keys.z) || inRange(keyval, keys.zero, keys.nine);
}

function inRange(keyval, first, last) {
  return keyval >= first && keyval <= last;
}

/**
 * @typedef {object} Keys
 * @property {number} SHIFT_MASK
 * @property {number} Escape
 * @property {number} BackSpace
 * @property {number} Tab
 * @property {number} A
 * @property {number} Z
 * @property {number} a
 * @property {number} z
 * @property {number} zero
 * @property {number} nine
 * @property {number[]} forbiddenWithShift navigation and editing keys that Shift alone must not take
 */
