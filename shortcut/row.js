// The preferences row that shows the drawing mode shortcut and records a new one in place, without a separate window.
// Selecting the row starts recording: its subtitle says what to press, in one line so the row keeps its height,
// the next key press decides (shortcut/accelerator.js), and leaving the row cancels. Backspace removes the shortcut, as
// the button beside it does.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import { gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { recordingAction } from './accelerator.js';

// GDK's key values for the rules in accelerator.js.
const KEYS = {
  SHIFT_MASK: Gdk.ModifierType.SHIFT_MASK,
  Escape: Gdk.KEY_Escape,
  BackSpace: Gdk.KEY_BackSpace,
  Tab: Gdk.KEY_Tab,
  A: Gdk.KEY_A,
  Z: Gdk.KEY_Z,
  a: Gdk.KEY_a,
  z: Gdk.KEY_z,
  zero: Gdk.KEY_0,
  nine: Gdk.KEY_9,
  forbiddenWithShift: [
    Gdk.KEY_Home,
    Gdk.KEY_Left,
    Gdk.KEY_Up,
    Gdk.KEY_Right,
    Gdk.KEY_Down,
    Gdk.KEY_Page_Up,
    Gdk.KEY_Page_Down,
    Gdk.KEY_End,
    Gdk.KEY_Tab,
    Gdk.KEY_KP_Enter,
    Gdk.KEY_Return,
    Gdk.KEY_Mode_switch,
  ],
};

export const ShortcutRow = GObject.registerClass(
  class ShortcutRow extends Adw.ActionRow {
    /**
     * @param {Gio.Settings} settings the extension's settings
     * @param {string} key the settings key that holds the shortcut as a list of accelerators
     */
    constructor(settings, key) {
      super({ title: _('Turn drawing mode on or off'), activatable: true });
      this._settings = settings;
      this._key = key;
      this._recording = false;

      this._label = new Gtk.ShortcutLabel({ disabled_text: _('None'), valign: Gtk.Align.CENTER });
      const removeLabel = _('Remove shortcut');
      this._remove = new Gtk.Button({
        icon_name: 'edit-clear-symbolic',
        has_frame: false,
        valign: Gtk.Align.CENTER,
        tooltip_text: removeLabel,
      });
      this._remove.update_property([Gtk.AccessibleProperty.LABEL], [removeLabel]);
      this._remove.connect('clicked', () => this._settings.set_strv(this._key, []));
      this.add_suffix(this._label);
      this.add_suffix(this._remove);

      // Capture phase, so Esc reaches the row before the window, which would close on it.
      const keys = new Gtk.EventControllerKey({ propagation_phase: Gtk.PropagationPhase.CAPTURE });
      keys.connect('key-pressed', (_controller, keyval, keycode, state) => this._onKeyPressed(keyval, keycode, state));
      this.add_controller(keys);
      const focus = new Gtk.EventControllerFocus();
      focus.connect('leave', () => this._setRecording(false));
      this.add_controller(focus);

      this.connect('activated', () => this._setRecording(!this._recording));
      const changed = this._settings.connect(`changed::${this._key}`, () => this._sync());
      this.connect('destroy', () => this._settings.disconnect(changed));
      this._sync();
    }

    _onKeyPressed(keyval, keycode, state) {
      if (!this._recording) return Gdk.EVENT_PROPAGATE;
      const mask = state & Gtk.accelerator_get_default_mod_mask() & ~Gdk.ModifierType.LOCK_MASK;
      const action = recordingAction({ keyval, keycode, mask }, KEYS, (k, m) => Gtk.accelerator_valid(k, m));
      if (action === 'ignore') return Gdk.EVENT_STOP;
      if (action === 'clear') this._settings.set_strv(this._key, []);
      if (action === 'set') this._settings.set_strv(this._key, [Gtk.accelerator_name_with_keycode(null, keyval, keycode, mask)]);
      this._setRecording(false);
      return Gdk.EVENT_STOP;
    }

    _setRecording(recording) {
      if (this._recording === recording) return;
      this._recording = recording;
      if (recording) this.grab_focus();
      this._sync();
    }

    _sync() {
      const accelerator = this._settings.get_strv(this._key)[0] ?? '';
      this._label.accelerator = accelerator;
      // The button keeps its place while hidden, so the row does not shift when a shortcut is removed.
      this._remove.opacity = accelerator !== '' && !this._recording ? 1 : 0;
      this._remove.sensitive = accelerator !== '' && !this._recording;
      this.subtitle = this._recording ? _('Press the new shortcut; Esc cancels') : _('Select to change');
    }
  }
);
