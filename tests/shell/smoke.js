// Smoke test of the Shell side (S1, S2), the outer half: it builds a sandbox for a headless GNOME Shell and runs
// session.js inside it. The sandbox has its own home folder, runtime folder, D-Bus session and settings database, so
// the session of the person running it is never touched, even where the extension is installed there; the script also
// compares the real cursor theme before and after the run and fails if it changed.
//
//   make pack && gjs -m tests/shell/smoke.js [--screenshots DIR]
//
// Screenshots of Quick Settings and the preferences, in Light and Dark and in English and German, land in DIR (by
// default a new folder in the temporary directory, printed at the end) for a person to look at.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

const root = GLib.path_get_dirname(GLib.path_get_dirname(GLib.path_get_dirname(GLib.filename_from_uri(import.meta.url)[0])));
// metadata.json is the one source of the UUID.
const UUID = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(`${root}/metadata.json`)[1])).uuid;
const HELPER_UUID = 'drawing-mode-toggle-smoke@tests';
const WAYLAND_DISPLAY = 'wayland-drawing-mode-smoke';

function argument(name) {
  const index = System.programArgs.indexOf(name);
  return index >= 0 ? System.programArgs[index + 1] : null;
}

function run(argv, environment) {
  const launcher = new Gio.SubprocessLauncher({ flags: Gio.SubprocessFlags.NONE });
  if (environment) launcher.set_environ(environment);
  const process = launcher.spawnv(argv);
  process.wait(null);
  return process.get_exit_status();
}

function copyHelper(home) {
  const target = GLib.build_filenamev([home, '.local', 'share', 'gnome-shell', 'extensions', HELPER_UUID]);
  GLib.mkdir_with_parents(target, 0o700);
  for (const name of ['metadata.json', 'extension.js']) {
    const source = Gio.File.new_for_path(GLib.build_filenamev([root, 'tests', 'shell', 'helper', name]));
    source.copy(Gio.File.new_for_path(GLib.build_filenamev([target, name])), Gio.FileCopyFlags.OVERWRITE, null, null);
  }
}

// Removes only the two folders this script made, by their own prefix. Services of the test session that exit after
// the bus closes (dconf, PulseAudio clients) can still write into them for a moment, so the removal is repeated until
// both stay gone.
function removeSandbox(...paths) {
  const own = paths.filter((path) => path && GLib.path_get_basename(path).startsWith('dmt-smoke-'));
  for (let attempt = 0; attempt < 10 && own.some((path) => GLib.file_test(path, GLib.FileTest.EXISTS)); attempt++) {
    run(['rm', '-rf', '--', ...own]);
    GLib.usleep(500000);
  }
}

function realCursorTheme() {
  return new Gio.Settings({ schema: 'org.gnome.desktop.interface' }).get_string('cursor-theme');
}

function main() {
  const zip = GLib.build_filenamev([root, 'dist', `${UUID}.shell-extension.zip`]);
  if (!GLib.file_test(zip, GLib.FileTest.EXISTS)) {
    printerr(`${zip} is missing; run make pack first.`);
    return 2;
  }
  const screenshots = argument('--screenshots') ?? GLib.dir_make_tmp('drawing-mode-screenshots-XXXXXX');
  GLib.mkdir_with_parents(screenshots, 0o755);

  // The Wayland socket path must stay under 108 bytes, so the runtime folder sits in the short real one.
  const home = GLib.dir_make_tmp('dmt-smoke-XXXXXX');
  const runtime = GLib.build_filenamev([GLib.get_user_runtime_dir(), `dmt-smoke-${GLib.uuid_string_random().slice(0, 8)}`]);
  GLib.mkdir_with_parents(runtime, 0o700);
  const environment = [
    `PATH=${GLib.getenv('PATH')}`,
    `HOME=${home}`,
    `XDG_RUNTIME_DIR=${runtime}`,
    `XDG_CONFIG_HOME=${home}/.config`,
    `XDG_DATA_HOME=${home}/.local/share`,
    `XDG_CACHE_HOME=${home}/.cache`,
    `WAYLAND_DISPLAY=${WAYLAND_DISPLAY}`,
    'GDK_BACKEND=wayland',
    'LANG=C.UTF-8',
    'NO_AT_BRIDGE=1',
  ];

  const before = realCursorTheme();
  let status;
  try {
    status = run(['gnome-extensions', 'install', '--force', zip], environment);
    if (status === 0) {
      copyHelper(home);
      const session = GLib.build_filenamev([root, 'tests', 'shell', 'session.js']);
      status = run(['dbus-run-session', '--', 'gjs', '-m', session, '--screenshots', screenshots], environment);
    }
  } finally {
    removeSandbox(home, runtime);
  }
  const after = realCursorTheme();
  if (after !== before) {
    printerr(`not ok - the real cursor theme changed from ${before} to ${after}`);
    status = 1;
  }
  print(`Screenshots: ${screenshots}`);
  return status;
}

System.exit(main());
