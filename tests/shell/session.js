// Smoke test of the Shell side, the inner half: runs inside the sandbox of smoke.js, on its own D-Bus session. It
// starts a headless GNOME Shell with the installed extension and the helper (helper/extension.js), checks what a person
// does with the extension, and saves screenshots. Prints one "ok" or "not ok" line per check; exits 1 on any failure.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

// metadata.json is the one source of the UUID; this file sits two folders below it.
const metadataPath = GLib.build_filenamev([GLib.path_get_dirname(GLib.filename_from_uri(import.meta.url)[0]), '..', '..', 'metadata.json']);
const UUID = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(metadataPath)[1])).uuid;
const HELPER_UUID = 'drawing-mode-toggle-smoke@tests';
const HELPER_PATH = '/org/gnome/Shell/Extensions/DrawingModeToggleSmoke';
const HELPER_INTERFACE = 'org.gnome.Shell.Extensions.DrawingModeToggleSmoke';
const STARTUP_SETTLE_MS = 1000; // the startup animation into the overview
const ACTIVE = 1; // ExtensionState.ACTIVE (ENABLED before GNOME 46)
const SHORTCUT = [0xffe3, 0xffe9, 0x64]; // Control_L, Alt_L, d: the default <Control><Alt>d
const home = GLib.get_home_dir();
const screenshots = System.programArgs[System.programArgs.indexOf('--screenshots') + 1];

Gio._promisify(Gio.DBusConnection.prototype, 'call');

const desktop = new Gio.Settings({ schema: 'org.gnome.desktop.interface' });
const extensionSettings = (() => {
  const dir = GLib.build_filenamev([home, '.local', 'share', 'gnome-shell', 'extensions', UUID, 'schemas']);
  const source = Gio.SettingsSchemaSource.new_from_directory(dir, Gio.SettingsSchemaSource.get_default(), false);
  return new Gio.Settings({ settings_schema: source.lookup('org.gnome.shell.extensions.drawing-mode-toggle', false) });
})();

let failures = 0;
function check(name, passed, detail = '') {
  print(`${passed ? 'ok' : 'not ok'} - ${name}${passed || !detail ? '' : `: ${detail}`}`);
  if (!passed) failures++;
}

function sleep(ms) {
  return new Promise((resolve) => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => (resolve(), GLib.SOURCE_REMOVE)));
}

async function waitFor(read, wanted, timeoutMs = 5000) {
  for (let waited = 0; waited < timeoutMs; waited += 100) {
    if (read() === wanted) return wanted;
    await sleep(100);
  }
  return read();
}

function call(path, iface, method, parameters, replyType = null) {
  const bus = Gio.DBus.session;
  return bus.call('org.gnome.Shell', path, iface, method, parameters, replyType, Gio.DBusCallFlags.NONE, 10000, null);
}

const helper = (method, parameters) => call(HELPER_PATH, HELPER_INTERFACE, method, parameters);
const pressShortcut = () => helper('PressKeys', new GLib.Variant('(au)', [SHORTCUT]));

async function extensionInfo(uuid) {
  try {
    const reply = await call('/org/gnome/Shell', 'org.gnome.Shell.Extensions', 'GetExtensionInfo', new GLib.Variant('(s)', [uuid]));
    return reply.recursiveUnpack()[0];
  } catch {
    return null; // The Shell is not on the bus yet: keep waiting.
  }
}

// gettext ignores LANGUAGE under the C locale, so each run gets a real one. The preferences app is started by the bus,
// which passes its own activation environment, so that gets the language too.
const LOCALES = { en: 'en_US.UTF-8', de: 'de_DE.UTF-8' };

async function setLanguage(language) {
  const variables = new GLib.Variant('(a{ss})', [{ LANG: LOCALES[language], LANGUAGE: language }]);
  await Gio.DBus.session.call(
    'org.freedesktop.DBus',
    '/org/freedesktop/DBus',
    'org.freedesktop.DBus',
    'UpdateActivationEnvironment',
    variables,
    null,
    Gio.DBusCallFlags.NONE,
    5000,
    null
  );
}

async function startShell(language, log) {
  await setLanguage(language);
  const launcher = new Gio.SubprocessLauncher({ flags: Gio.SubprocessFlags.NONE });
  launcher.setenv('LANG', LOCALES[language], true);
  launcher.setenv('LANGUAGE', language, true);
  launcher.set_stdout_file_path(log);
  launcher.set_stderr_file_path(log);
  const wayland = GLib.getenv('WAYLAND_DISPLAY');
  const shell = launcher.spawnv([
    'gnome-shell',
    '--headless',
    '--virtual-monitor',
    '1280x800',
    '--no-x11',
    '--wayland',
    '--wayland-display',
    wayland,
  ]);
  for (let waited = 0; waited < 30000; waited += 250) {
    const [main, helperInfo] = [await extensionInfo(UUID), await extensionInfo(HELPER_UUID)];
    if (main?.state === ACTIVE && helperInfo?.state === ACTIVE) return { shell, info: main, helperInfo };
    if (main?.error || helperInfo?.error) return { shell, info: main, helperInfo };
    await sleep(250);
  }
  return { shell, info: await extensionInfo(UUID), helperInfo: await extensionInfo(HELPER_UUID) };
}

// Waits up to 30 s for GNOME Shell to finish starting. A fixed second was not always enough: on GNOME 46 in Fedora 40,
// the first start in a fresh container on a loaded machine took longer, and the first key press, the first screenshot
// (black) and the preferences window went nowhere, while the next start in the same container passed.
async function waitForStartup() {
  for (let waited = 0; waited < 30000; waited += 250) {
    const [complete] = (await helper('StartupComplete', null)).deepUnpack();
    if (complete) return true;
    await sleep(250);
  }
  return false;
}

async function stopShell(shell) {
  shell.send_signal(15);
  await new Promise((resolve) => shell.wait_async(null, () => resolve()));
}

// Waits for the desktop's cursor theme and checks it; the sequence stops at the first miss, so no later check passes
// on a state it did not cause.
async function expectTheme(name, wanted) {
  const theme = await waitFor(() => desktop.get_string('cursor-theme'), wanted);
  check(name, theme === wanted, `cursor theme ${theme}, expected ${wanted}`);
  return theme === wanted;
}

const extensionCall = (method) => call('/org/gnome/Shell', 'org.gnome.Shell.Extensions', method, new GLib.Variant('(s)', [UUID]));

async function checkBehavior() {
  desktop.set_string('cursor-theme', 'Bibata-Smoke');
  const saved = await waitFor(() => extensionSettings.get_string('previous-cursor-theme'), 'Bibata-Smoke');
  check('remembers a cursor theme chosen while drawing mode is off', saved === 'Bibata-Smoke', `saved ${saved}`);

  const installed = GLib.build_filenamev([home, '.local', 'share', 'icons', 'transparent', 'index.theme']);
  check('installs the transparent cursor theme on first start', GLib.file_test(installed, GLib.FileTest.EXISTS));

  await pressShortcut();
  if (!(await expectTheme('the shortcut turns drawing mode on', 'transparent'))) return;
  await pressShortcut();
  if (!(await expectTheme('the shortcut turns drawing mode off and restores the theme', 'Bibata-Smoke'))) return;

  await pressShortcut();
  if (!(await expectTheme('the shortcut turns drawing mode on again', 'transparent'))) return;
  await extensionCall('DisableExtension');
  await expectTheme('disabling the extension during drawing mode brings the cursor back', 'Bibata-Smoke');
  await extensionCall('EnableExtension');
  await sleep(1000);
  const again = await extensionInfo(UUID);
  check('enables again after being disabled', again?.state === ACTIVE, again?.error || `state ${again?.state}`);
}

// Whether the desktop shows drawing mode's state: the transparent theme while it is on, any other theme while it is off.
const drawingModeShows = (state) => (desktop.get_string('cursor-theme') === 'transparent') === (state === 'on');

async function takeScreenshots(language) {
  // A slow machine can handle the shortcut only after Quick Settings has opened and taken the keyboard, so each
  // screenshot waits until the theme shows the state its name says, and the run fails if it never does.
  const wrong = [];
  for (const scheme of ['prefer-light', 'prefer-dark']) {
    desktop.set_string('color-scheme', scheme);
    const look = scheme === 'prefer-dark' ? 'dark' : 'light';
    for (const state of ['off', 'on']) {
      if (state === 'on') await pressShortcut();
      const name = `${language}-${look}-quick-settings-${state}`;
      if (!(await waitFor(() => drawingModeShows(state), true))) wrong.push(name);
      await helper('ShowQuickSettings', new GLib.Variant('(b)', [true]));
      await sleep(800);
      await helper('Screenshot', new GLib.Variant('(s)', [`${screenshots}/${name}.png`]));
      await helper('ShowQuickSettings', new GLib.Variant('(b)', [false]));
      if (state === 'on') {
        await pressShortcut();
        if (!(await waitFor(() => drawingModeShows('off'), true))) wrong.push(`${name} (turning it off again)`);
      }
    }
  }
  check(`[${language}] each Quick Settings screenshot shows the state it is named after`, wrong.length === 0, wrong.join(', '));
  const prefs = Gio.Subprocess.new(['gnome-extensions', 'prefs', UUID], Gio.SubprocessFlags.NONE);
  prefs.wait(null);
  for (const scheme of ['prefer-light', 'prefer-dark']) {
    desktop.set_string('color-scheme', scheme);
    await sleep(2500);
    const look = scheme === 'prefer-dark' ? 'dark' : 'light';
    await helper('Screenshot', new GLib.Variant('(s)', [`${screenshots}/${language}-${look}-preferences.png`]));
  }
  if (language === 'en') await checkShortcutRecording();
}

const keys = (...keyvals) => helper('PressKeys', new GLib.Variant('(au)', [keyvals]));
const TAB = 0xff09;
const RETURN = 0xff0d;
const ESCAPE = 0xff1b;

// Records a shortcut in the open preferences with the keyboard alone: Tab to the shortcut row (after the switch row
// and the theme row), Enter starts recording, the next shortcut is saved, and Esc leaves an unchanged one alone.
async function checkShortcutRecording() {
  const shortcut = () => extensionSettings.get_strv('toggle-shortcut').join(',');
  for (let step = 0; step < 3; step++) await keys(TAB);
  await keys(RETURN);
  await sleep(500);
  await helper('Screenshot', new GLib.Variant('(s)', [`${screenshots}/en-dark-preferences-recording.png`]));
  await keys(0xffe3, 0xffe9, 0x6b); // Control_L, Alt_L, k
  const recorded = await waitFor(shortcut, '<Control><Alt>k');
  check('the preferences record a new shortcut in the row', recorded === '<Control><Alt>k', `shortcut ${recorded}`);
  await keys(RETURN);
  await sleep(300);
  await keys(ESCAPE);
  await sleep(500);
  check('Esc cancels recording and keeps the shortcut', shortcut() === '<Control><Alt>k', `shortcut ${shortcut()}`);
  extensionSettings.set_strv('toggle-shortcut', ['<Control><Alt>d']);
}

async function main() {
  const shell = new Gio.Settings({ schema: 'org.gnome.shell' });
  shell.set_strv('enabled-extensions', [UUID, HELPER_UUID]);
  // The welcome dialog of a new session is modal, and the shortcut works only in the normal desktop and the overview.
  shell.set_string('welcome-dialog-last-shown-version', '9999');
  desktop.set_string('cursor-theme', 'Adwaita');

  for (const language of ['en', 'de']) {
    const log = GLib.build_filenamev([home, `shell-${language}.log`]);
    const { shell, info, helperInfo } = await startShell(language, log);
    check(`[${language}] the extension starts without an error`, info?.state === ACTIVE, info?.error || `state ${info?.state}`);
    check(`[${language}] the test helper starts`, helperInfo?.state === ACTIVE, helperInfo?.error || `state ${helperInfo?.state}`);
    if (info?.state === ACTIVE && helperInfo?.state === ACTIVE) {
      check(`[${language}] GNOME Shell finishes starting`, await waitForStartup());
      await sleep(STARTUP_SETTLE_MS);
      if (language === 'en') await checkBehavior();
      await takeScreenshots(language);
    }
    await stopShell(shell);
    // The Shell's log goes beside the screenshots, so a failed run can be read after the sandbox is gone.
    Gio.File.new_for_path(log).copy(Gio.File.new_for_path(`${screenshots}/shell-${language}.log`), Gio.FileCopyFlags.OVERWRITE, null, null);
    const [, contents] = GLib.file_get_contents(log);
    const errors = new TextDecoder()
      .decode(contents)
      .split('\n')
      .filter((line) => /JS (ERROR|WARNING)/.test(line) || line.includes(UUID));
    check(`[${language}] the Shell log has no error of the extension`, errors.length === 0, errors.join(' | '));
  }
  return failures === 0 ? 0 : 1;
}

const loop = new GLib.MainLoop(null, false);
let status = 1;
main()
  .then((code) => (status = code))
  .catch((e) => printerr(`not ok - the smoke test crashed: ${e}\n${e.stack}`))
  .finally(() => loop.quit());
await loop.runAsync();
System.exit(status);
