// A helper extension for the smoke test only (tests/shell/smoke.js). Inside a headless test session nobody can press
// keys or look at the screen, so this extension does it: it presses keys through a virtual keyboard (the same path as a
// real one, so the Shell's shortcut handling runs), opens Quick Settings and saves screenshots. It is never packed into
// the zip and never installed outside a test session.
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const OBJECT_PATH = '/org/gnome/Shell/Extensions/DrawingModeToggleSmoke';
const INTERFACE = `
<node>
  <interface name="org.gnome.Shell.Extensions.DrawingModeToggleSmoke">
    <method name="PressKeys"><arg type="au" direction="in" name="keyvals"/></method>
    <method name="ShowQuickSettings"><arg type="b" direction="in" name="open"/></method>
    <method name="Screenshot"><arg type="s" direction="in" name="path"/></method>
    <method name="StartupComplete"><arg type="b" direction="out" name="complete"/></method>
  </interface>
</node>`;

Gio._promisify(Shell.Screenshot.prototype, 'screenshot');

export default class SmokeHelper extends Extension {
  enable() {
    // GNOME 47 moved the backend from Clutter.get_default_backend() to the stage's context.
    const backend = global.stage.context?.get_backend?.() ?? Clutter.get_default_backend();
    const seat = backend.get_default_seat();
    this._keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
    this._object = Gio.DBusExportedObject.wrapJSObject(INTERFACE, this);
    this._object.export(Gio.DBus.session, OBJECT_PATH);
  }

  disable() {
    this._object.unexport();
    this._object = null;
    this._keyboard = null;
  }

  /**
   * Whether GNOME Shell has finished starting, its startup animation included; before that, key presses and screenshots
   * can reach a stage that is not drawn yet. GNOME Shell has no public flag for it, so this reads the layout manager's.
   */
  StartupComplete() {
    return !Main.layoutManager._startingUp;
  }

  /** Presses the keys in order and releases them in reverse, like a person pressing a shortcut. */
  PressKeys(keyvals) {
    for (const keyval of keyvals) this._keyboard.notify_keyval(GLib.get_monotonic_time(), keyval, Clutter.KeyState.PRESSED);
    for (const keyval of [...keyvals].reverse()) this._keyboard.notify_keyval(GLib.get_monotonic_time(), keyval, Clutter.KeyState.RELEASED);
  }

  ShowQuickSettings(open) {
    if (Main.overview.visible) Main.overview.hide();
    const menu = Main.panel.statusArea.quickSettings.menu;
    if (open) menu.open(0);
    else menu.close(0);
  }

  async ScreenshotAsync([path], invocation) {
    try {
      const stream = Gio.File.new_for_path(path).replace(null, false, Gio.FileCreateFlags.NONE, null);
      await new Shell.Screenshot().screenshot(false, stream);
      stream.close(null);
      invocation.return_value(null);
    } catch (e) {
      invocation.return_gerror(e);
    }
  }
}
