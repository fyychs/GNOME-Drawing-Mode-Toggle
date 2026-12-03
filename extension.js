// Drawing Mode Toggle's entry point in GNOME Shell. While the extension is enabled it shows the Quick Settings toggle
// and the top bar icon (drawing/indicator.js) and listens for the shortcut; disabling it brings the cursor back.
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

import { DrawingModeIndicator } from './drawing/indicator.js';

const SHORTCUT_KEY = 'toggle-shortcut';

export default class DrawingModeExtension extends Extension {
  enable() {
    this._settings = this.getSettings();
    this._indicator = new DrawingModeIndicator(this.path, this._settings);
    Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    Main.wm.addKeybinding(
      SHORTCUT_KEY,
      this._settings,
      Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
      Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
      () => this._indicator.toggle()
    );
  }

  // GNOME Shell also disables extensions while the screen is locked; drawing mode ends then, and the cursor is visible
  // on the lock screen.
  disable() {
    Main.wm.removeKeybinding(SHORTCUT_KEY);
    this._indicator.endDrawingMode();
    this._indicator.destroy();
    this._indicator = null;
    this._settings = null;
  }
}
