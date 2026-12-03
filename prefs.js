// The preferences window: whether the top bar shows an icon during drawing mode, which cursor theme comes back when
// it ends, so that the window says what drawing mode changes, and the shortcut. GTK 4 and libadwaita style it
// (docs/adr/0001).
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { ShortcutRow } from './shortcut/row.js';

export default class DrawingModePreferences extends ExtensionPreferences {
  fillPreferencesWindow(window) {
    const settings = this.getSettings();
    const page = new Adw.PreferencesPage({ title: _('General'), icon_name: 'input-tablet-symbolic' });
    page.add(drawingModeGroup(settings));
    page.add(shortcutGroup(settings));
    page.add(aboutGroup(this.metadata));
    window.add(page);
    // The German text is taller than the English; at libadwaita's default height the window cut off the last row in
    // German (smoke test screenshots, 2026-12-02). 640 px shows every row in both languages; GTK shrinks it on smaller
    // screens, where the page scrolls.
    const [width] = window.get_default_size();
    window.set_default_size(width, 640);
  }
}

function drawingModeGroup(settings) {
  const group = new Adw.PreferencesGroup({
    title: _('Drawing mode'),
    description: _(
      'Drawing mode hides the cursor by switching the desktop’s cursor theme to a transparent one, and brings back the theme below when it ends.'
    ),
  });

  // The switch is named after what happens when it is on, and the line below it says what applies now.
  const indicator = new Adw.SwitchRow({ title: _('Show an icon in the top bar') });
  settings.bind('show-indicator', indicator, 'active', Gio.SettingsBindFlags.DEFAULT);
  const describeIndicator = () => {
    indicator.subtitle = indicator.active
      ? _('On. A tablet icon shows in the top bar while drawing mode is on.')
      : _('Off. Only Quick Settings shows whether drawing mode is on.');
  };
  indicator.connect('notify::active', describeIndicator);
  describeIndicator();
  group.add(indicator);

  const restore = new Adw.ActionRow({ title: _('Cursor theme after drawing mode'), subtitle_selectable: true });
  const describeRestore = () => (restore.subtitle = settings.get_string('previous-cursor-theme'));
  const changed = settings.connect('changed::previous-cursor-theme', describeRestore);
  restore.connect('destroy', () => settings.disconnect(changed));
  describeRestore();
  group.add(restore);
  return group;
}

function shortcutGroup(settings) {
  const group = new Adw.PreferencesGroup({ title: _('Shortcut') });
  group.add(new ShortcutRow(settings, 'toggle-shortcut'));
  return group;
}

function aboutGroup(metadata) {
  const group = new Adw.PreferencesGroup({ title: _('About') });
  // metadata.json's version-name is the one source of the version.
  group.add(new Adw.ActionRow({ title: _('Version'), subtitle: metadata['version-name'], subtitle_selectable: true }));
  const project = new Adw.ActionRow({ title: _('Project page'), subtitle: metadata.url, activatable: true });
  project.add_suffix(new Gtk.Image({ icon_name: 'adw-external-link-symbolic' }));
  project.connect('activated', () => new Gtk.UriLauncher({ uri: metadata.url }).launch(project.get_root(), null, null));
  group.add(project);
  return group;
}
