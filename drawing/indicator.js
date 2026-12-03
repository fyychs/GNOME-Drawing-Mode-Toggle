// The Shell side of drawing mode: the Quick Settings toggle, the top bar icon while drawing mode is on, and the
// on-screen message after each switch. Which theme to set comes from cursorTheme.js; this file reads the settings,
// applies the decision and keeps the toggle in step when the cursor theme changes elsewhere (GNOME Tweaks, gsettings).
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { gettext as _ } from 'resource:///org/gnome/shell/extensions/extension.js';
import { QuickToggle, SystemIndicator } from 'resource:///org/gnome/shell/ui/quickSettings.js';

import * as CursorTheme from './cursorTheme.js';
import { installTransparentTheme } from './themeInstall.js';

const INTERFACE_SCHEMA = 'org.gnome.desktop.interface';
const CURSOR_THEME_KEY = 'cursor-theme';
const SAVED_THEME_KEY = 'previous-cursor-theme';
const SHOW_INDICATOR_KEY = 'show-indicator';
const ICON_DRAWING = 'input-tablet-symbolic';
const ICON_POINTER = 'input-mouse-symbolic';

const DrawingModeToggle = GObject.registerClass(
  class DrawingModeToggle extends QuickToggle {
    constructor() {
      // Header capitals like GNOME's own tiles beside it (Dark Style, Power Mode): docs/adr/0001.
      super({ title: _('Drawing Mode'), iconName: ICON_DRAWING, toggleMode: true });
    }
  }
);

export const DrawingModeIndicator = GObject.registerClass(
  class DrawingModeIndicator extends SystemIndicator {
    /**
     * @param {string} extensionPath the extension's folder, which holds the bundled cursor theme
     * @param {Gio.Settings} settings the extension's settings
     */
    constructor(extensionPath, settings) {
      super();
      this._settings = settings;
      this._interface = new Gio.Settings({ schema: INTERFACE_SCHEMA });
      this._transparentInstalled = installTransparentTheme(extensionPath);

      this._icon = this._addIndicator();
      this._icon.iconName = ICON_DRAWING;
      this._toggle = new DrawingModeToggle();
      this.quickSettingsItems.push(this._toggle);

      // connectObject ties each handler to this indicator, so destroy() disconnects them all.
      this._toggle.connectObject('clicked', () => this.toggle(), this);
      this._interface.connectObject(`changed::${CURSOR_THEME_KEY}`, () => this._sync(), this);
      this._settings.connectObject(`changed::${SHOW_INDICATOR_KEY}`, () => this._sync(), this);
      this._sync();
    }

    /** Turns drawing mode on or off, from the toggle or the shortcut. */
    toggle() {
      const result = CursorTheme.toggle({
        current: this._interface.get_string(CURSOR_THEME_KEY),
        saved: this._settings.get_string(SAVED_THEME_KEY),
        systemDefault: this._systemDefaultTheme(),
        transparentInstalled: this._transparentInstalled,
      });
      if (result.kind === 'transparent-missing') {
        // The toggle flipped itself on click; put it back and say why nothing happened.
        this._sync();
        showMessage(ICON_POINTER, _('Transparent cursor theme missing'));
        return;
      }
      if (result.save !== null) this._settings.set_string(SAVED_THEME_KEY, result.save);
      this._interface.set_string(CURSOR_THEME_KEY, result.theme);
      if (CursorTheme.isDrawingMode(result.theme)) showMessage(ICON_DRAWING, _('Drawing mode on'));
      else showMessage(ICON_POINTER, _('Drawing mode off'));
    }

    /** Brings the cursor back when the extension is disabled, so it never stays hidden without a way to show it. */
    endDrawingMode() {
      if (!CursorTheme.isDrawingMode(this._interface.get_string(CURSOR_THEME_KEY))) return;
      const saved = this._settings.get_string(SAVED_THEME_KEY);
      this._interface.set_string(CURSOR_THEME_KEY, CursorTheme.themeToRestore(saved, this._systemDefaultTheme()));
    }

    // The theme a reset would give: the administrator's default or the schema's. Every key of an installed schema has
    // one, so the value is never null.
    _systemDefaultTheme() {
      return this._interface.get_default_value(CURSOR_THEME_KEY).unpack();
    }

    _sync() {
      const current = this._interface.get_string(CURSOR_THEME_KEY);
      // A theme chosen while drawing mode is off is the one to bring back later.
      const remember = CursorTheme.themeToRemember(current);
      if (remember !== null && remember !== this._settings.get_string(SAVED_THEME_KEY))
        this._settings.set_string(SAVED_THEME_KEY, remember);

      const drawing = CursorTheme.isDrawingMode(current);
      if (this._toggle.checked !== drawing) this._toggle.checked = drawing;
      this._icon.visible = drawing && this._settings.get_boolean(SHOW_INDICATOR_KEY);
      if (!this._transparentInstalled) this._toggle.subtitle = _('Cursor theme missing');
      else this._toggle.subtitle = drawing ? _('Cursor hidden') : _('Cursor visible');
    }

    destroy() {
      this.quickSettingsItems.forEach((item) => item.destroy());
      super.destroy();
    }
  }
);

// GNOME Shell 49 added showAll(); 45 to 48 show the message on all monitors with show(-1, ...) (gjs.guide, port to 49).
function showMessage(iconName, text) {
  const icon = Gio.Icon.new_for_string(iconName);
  const osd = Main.osdWindowManager;
  if (typeof osd.showAll === 'function') osd.showAll(icon, text, null);
  else osd.show(-1, icon, text, null);
}
