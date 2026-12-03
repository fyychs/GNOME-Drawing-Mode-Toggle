// The smoke test inside a Fedora container, run as root by tests/shell/fedora/run.js. It starts a system bus with
// python-dbusmock's logind, UPower and NetworkManager, which GNOME Shell asks at start, runs smoke.js as an ordinary
// user, and leaves version.txt, smoke.log and the screenshots in /out, owned by whoever owns /out on the host. The
// container's exit status is the smoke test's.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

const OUT = '/out';
const USER = 'tester';
const SCREENSHOTS = '/tmp/screens';
const MOCKS = { logind: 'org.freedesktop.login1', upower: 'org.freedesktop.UPower', networkmanager: 'org.freedesktop.NetworkManager' };

function spawn(argv, output = null) {
  const launcher = new Gio.SubprocessLauncher({ flags: Gio.SubprocessFlags.NONE });
  if (output) {
    launcher.set_stdout_file_path(output);
    launcher.set_stderr_file_path(output);
  }
  return launcher.spawnv(argv);
}

function run(argv, output = null) {
  const process = spawn(argv, output);
  process.wait(null);
  return process.get_exit_status();
}

// Asks the system bus through gdbus, a process of its own: in the GJS process that started the bus, connecting to it
// failed with "No such file or directory" on Fedora 40 (GLib 2.80), although the socket was there and every process
// started afterwards connected.
function hasOwner(name) {
  const argv = ['gdbus', 'call', '--system', '--dest', 'org.freedesktop.DBus', '--object-path', '/org/freedesktop/DBus'];
  const process = Gio.Subprocess.new(
    [...argv, '--method', 'org.freedesktop.DBus.NameHasOwner', name],
    Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE
  );
  const [, stdout] = process.communicate_utf8(null, null);
  return process.get_successful() && stdout.includes('true');
}

// Waits up to 10 s for each mock to own its name on the system bus.
function startMocks() {
  GLib.mkdir_with_parents('/run/dbus', 0o755);
  if (run(['dbus-daemon', '--system', '--fork']) !== 0) return 'the system bus did not start';
  for (const template of Object.keys(MOCKS))
    spawn(['python3', '-m', 'dbusmock', '--system', '--template', template], `${OUT}/mock-${template}.log`);
  for (const [template, name] of Object.entries(MOCKS)) {
    let attempt = 0;
    while (!hasOwner(name) && attempt++ < 100) GLib.usleep(100000);
    if (!hasOwner(name)) return `the ${template} mock did not start (${OUT}/mock-${template}.log)`;
  }
  return null;
}

function main() {
  const failure = startMocks();
  if (failure) {
    printerr(failure);
    return 3;
  }
  run(['gnome-shell', '--version'], `${OUT}/version.txt`);
  run(['install', '-d', '-o', USER, '-m', '700', '/tmp/runtime']);
  // smoke.js compares the real cursor theme before and after its run; the container has no settings database of its
  // own, so that comparison reads one in memory.
  const status = run(
    [
      'runuser',
      '-u',
      USER,
      '--',
      'env',
      `HOME=/home/${USER}`,
      'XDG_RUNTIME_DIR=/tmp/runtime',
      'GSETTINGS_BACKEND=memory',
      'PATH=/usr/bin:/bin',
      'gjs',
      '-m',
      '/src/tests/shell/smoke.js',
      '--screenshots',
      SCREENSHOTS,
    ],
    `${OUT}/smoke.log`
  );
  run(['cp', '-r', SCREENSHOTS, `${OUT}/screens`]);
  const owner = Gio.File.new_for_path(OUT).query_info('unix::uid,unix::gid', Gio.FileQueryInfoFlags.NONE, null);
  run(['chown', '-R', `${owner.get_attribute_uint32('unix::uid')}:${owner.get_attribute_uint32('unix::gid')}`, OUT]);
  return status;
}

System.exit(main());
