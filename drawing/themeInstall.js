// Puts the bundled transparent cursor theme where cursor themes are found. GNOME has no API to install one, and the
// compositor and the apps search libXcursor's default path, which starts at ~/.local/share/icons and ~/.icons; a
// theme in XDG_DATA_HOME elsewhere would not be found, so the paths are built from the home folder on purpose.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import { TRANSPARENT_THEME } from './cursorTheme.js';

/**
 * Copies the theme from the extension's folder on first use and says whether the transparent theme is installed
 * afterwards. A failed copy is an expected failure: the toggle says so (drawing/indicator.js), and the log keeps the
 * reason for a bug report.
 */
export function installTransparentTheme(extensionPath) {
  const home = GLib.get_home_dir();
  const target = GLib.build_filenamev([home, '.local', 'share', 'icons', TRANSPARENT_THEME]);
  const legacy = GLib.build_filenamev([home, '.icons', TRANSPARENT_THEME]);
  if (isDirectory(target) || isDirectory(legacy)) return true;

  const bundled = GLib.build_filenamev([extensionPath, 'icons', TRANSPARENT_THEME]);
  try {
    copyDirectory(Gio.File.new_for_path(bundled), Gio.File.new_for_path(target));
    return true;
  } catch (e) {
    console.error(`Drawing Mode Toggle: could not install the transparent cursor theme to ${target}: ${e.message}`);
    return false;
  }
}

function isDirectory(path) {
  return GLib.file_test(path, GLib.FileTest.IS_DIR);
}

function copyDirectory(source, destination) {
  destination.make_directory_with_parents(null);
  const children = source.enumerate_children('standard::name,standard::type', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
  for (let info = children.next_file(null); info !== null; info = children.next_file(null)) {
    const from = source.get_child(info.get_name());
    const to = destination.get_child(info.get_name());
    if (info.get_file_type() === Gio.FileType.DIRECTORY) copyDirectory(from, to);
    else from.copy(to, Gio.FileCopyFlags.OVERWRITE, null, null);
  }
  children.close(null);
}
