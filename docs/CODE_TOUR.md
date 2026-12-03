# Code tour

A walk through every part of Drawing Mode Toggle: what each file does, why it is built that way, what the extension changes on the computer and how it puts it back, and how the code meets each rule of the extensions.gnome.org review guidelines. It is written so that I can answer a reviewer's questions about any line, and for anyone who wants to read or change the code.

## What it does

On Wayland, Chromium, and with it every Electron app, shows the system cursor as soon as the pen touches the screen, even when the page or app has hidden it with CSS `cursor: none` (Chromium issue 447172706, fixed in Chromium 160), so an arrow sits under the pen tip while drawing. The extension works around that with a setting GNOME already has (ADR 0008 says why this one): the desktop's cursor theme (`org.gnome.desktop.interface cursor-theme`). Drawing mode sets it to a bundled theme whose cursors are fully transparent, and setting it back to the person's own theme ends drawing mode. Nothing else on the system changes.

## Files

| File | Runs in | What it does |
|---|---|---|
| `extension.js` | GNOME Shell | Entry point: `enable()` and `disable()`, the shortcut. |
| `drawing/indicator.js` | GNOME Shell | The Quick Settings toggle, the top bar icon, the on-screen message; applies what `cursorTheme.js` decides. |
| `drawing/themeInstall.js` | GNOME Shell | Copies the transparent theme into the home folder the first time. |
| `drawing/cursorTheme.js` | nowhere on its own | Pure logic: which theme to set, which one to bring back. No GNOME import. |
| `prefs.js` | Preferences (GTK 4, libadwaita) | The preferences window. |
| `shortcut/row.js` | Preferences | The row that shows and records the shortcut. |
| `shortcut/accelerator.js` | nowhere on its own | Pure logic: which key presses count as a shortcut. No GNOME import. |
| `schemas/org.gnome.shell.extensions.drawing-mode-toggle.gschema.xml` | | The extension's three settings. |
| `icons/transparent/` | | The cursor theme: `index.theme` and 181 cursor files. |
| `po/de.po` | | German; `make pack` compiles it into `locale/` in the zip. |

The two pure modules hold every decision that can be tested without GNOME; Node's test runner checks them with full coverage (`tests/`). The GNOME files stay thin: they read settings, call the pure function and apply the result.

The cursor files are binary. Each is the same 16 by 16 Xcursor image with every pixel transparent, under one of the names applications ask for (`default`, `pointer`, `text`, `grab` and the rest). `tests/icons/transparentTheme.test.js` reads every file and checks both. They are copies, not links, because a zip and the cursor lookup both need a real file per name; each is about 1 KB.

## Lifecycle

**Loading.** The `DrawingModeExtension` class has no constructor of its own, and the modules hold only constants at their top level. Nothing is created or changed before `enable()`.

**`enable()`** (`extension.js`):

1. Reads the extension's settings (`this.getSettings()`, with the schema named in `metadata.json`).
2. Creates the `DrawingModeIndicator` (`drawing/indicator.js`), whose constructor
   - opens the desktop settings `org.gnome.desktop.interface`,
   - makes sure the transparent theme is installed (`installTransparentTheme`, below) and remembers whether it is,
   - adds the top bar icon and the Quick Settings toggle,
   - connects three signals with `connectObject` and the indicator as owner: the toggle's `clicked`, `changed::cursor-theme` of the desktop settings, and `changed::show-indicator` of its own settings,
   - and brings the toggle into step with the current theme (`_sync()`).
3. Adds the indicator to Quick Settings (`addExternalIndicator`).
4. Registers the shortcut with `Main.wm.addKeybinding`, read from the `toggle-shortcut` setting, ignoring key repeat, in the normal desktop and the overview.

**Using it.** A click on the toggle or the shortcut calls `toggle()`. It reads the current theme, the remembered theme and the desktop default, and asks `cursorTheme.toggle()` what to do:

- Drawing mode is off: remember the current theme (unless it is empty or already the transparent one), then set `transparent`.
- Drawing mode is on: set the remembered theme, else the desktop default, else `Adwaita`. A remembered or default `transparent` never counts, so drawing mode can always end.
- The transparent theme could not be installed: change nothing, put the toggle back and say "Transparent cursor theme missing".

Setting the cursor theme fires `changed::cursor-theme`, and `_sync()` updates the toggle, its subtitle ("Cursor hidden" or "Cursor visible") and the top bar icon. Because `_sync()` reacts to the setting and not to the click, the toggle also stays right when the theme changes elsewhere, in GNOME Tweaks or with `gsettings`. A theme someone chooses there while drawing mode is off becomes the one to bring back.

**`disable()`** (`extension.js`), in this order:

1. Removes the shortcut, so its callback can no longer run.
2. `endDrawingMode()`: if the cursor theme is `transparent`, sets the theme to bring back. The cursor is never left hidden without the extension that could show it again.
3. Destroys the indicator. Its `destroy()` destroys the Quick Settings toggle, then calls `super.destroy()` last, which destroys the top bar icon (a child of the indicator) and, through `connectObject`, disconnects all three signals.
4. Drops the references to the indicator and the settings.

**The lock screen.** `metadata.json` names no `session-modes`, so the extension runs in the normal session only. GNOME Shell disables it when the screen locks and enables it after unlocking: drawing mode ends on locking, and the cursor is visible on the lock screen.

## What it writes, and how it is put back

| What | When | Put back |
|---|---|---|
| `org.gnome.desktop.interface cursor-theme` | Set to `transparent` when drawing mode starts | Set to the remembered theme when drawing mode ends, and by `disable()` |
| The extension's own setting `previous-cursor-theme` | When drawing mode starts, and when someone picks another theme while it is off | Its own setting; it only names the theme to bring back |
| `~/.local/share/icons/transparent/` (182 small files) | Once, the first time the extension starts, unless it or `~/.icons/transparent` exists | Stays; see below |

Nothing else: no network, no subprocess, no clipboard, no other files.

**Why the theme is copied into the home folder.** Cursor themes are looked up by name in fixed folders: the default search path of libXcursor, which GNOME and the applications use, starts with `~/.local/share/icons` and `~/.icons`. The extension's own folder is not on it, and GNOME has no API to install a theme. `themeInstall.js` builds the path from the home folder on purpose: a theme under a different `XDG_DATA_HOME` would not be found.

**Why the folder stays after `disable()`.** GNOME Shell disables every extension at each screen lock. Removing the theme there would copy 182 files again at every unlock, and the folder does nothing while no setting names it. The README's uninstall section says it stays and can be deleted.

**The copy runs on the Shell's main loop**, synchronously, once per user: about 200 KB of small files. The toggle needs to know whether the theme exists before it shows its state. If a reviewer asks for it, the copy can move to Gio's asynchronous calls.

**If the cursor ever stays hidden**, for example because GNOME Shell crashed during drawing mode and the extension was not enabled again: turning the extension on and drawing mode off brings it back, and so does `gsettings reset org.gnome.desktop.interface cursor-theme`.

## Error handling

There is one `try`/`catch`, in `drawing/themeInstall.js`, around copying the theme. Copying files can fail for reasons outside the extension's control: a full disk, a read-only or foreign-owned `~/.local/share/icons`. The catch logs the reason once with `console.error` (for a bug report), and `installTransparentTheme` returns `false`. The toggle then says "Cursor theme missing" and does not switch to a theme that does not exist.

Nothing else is wrapped. GSettings calls on keys of installed schemas, signal connections, `addKeybinding` and `destroy()` do not throw in normal operation, and a bug there should show in the log instead of being swallowed.

## Checks for things that may be missing

- `drawing/indicator.js`, `showMessage()`: `typeof osd.showAll === 'function'`. GNOME Shell 49 replaced the on-screen display's `show(monitorIndex, …)` with `showAll(…)`. On 45 to 48 the extension calls `show(-1, …)`, which shows the message on every monitor. Both are needed because `metadata.json` lists 45 to 51.
- `shortcut/row.js`, `_sync()`: `get_strv(key)[0] ?? ''`. The shortcut list is empty after someone removes the shortcut.

There is no other optional chaining and no other version check. The desktop's default cursor theme is read without one, because GIO returns a default for every key of an installed schema.

## Preferences

`prefs.js` builds one libadwaita page with three groups:

- **Drawing mode.** A sentence that says what drawing mode changes. "Show an icon in the top bar" is bound to its setting with `settings.bind`; the line under it says what applies now ("On. …" or "Off. …"). "Cursor theme after drawing mode" shows `previous-cursor-theme` and follows it; that handler is disconnected when the row is destroyed.
- **Shortcut.** `ShortcutRow` (`shortcut/row.js`) records a new shortcut in place: selecting the row starts recording and the subtitle says what to press. The next key press is judged by `shortcut/accelerator.js`, which follows GNOME Settings' own shortcut editor (`gnome-control-center`, `keyboard-shortcuts.c`, `is_valid_binding`). A shortcut needs a modifier, and Shift alone with a letter, digit or navigation key is refused because it would take ordinary typing. Esc cancels, Backspace removes the shortcut, and leaving the row cancels. The key controller runs in the capture phase so that Esc reaches the row before the window, which would close on it. The remove button stays in place while hidden, so the row does not shift.
- **About.** The version from `metadata.json`'s `version-name`, and the project page, opened with `Gtk.UriLauncher`.

The window opens 640 pixels high so that every row fits in German too.

## Languages

English is the source language; `po/de.po` holds German. `metadata.json` names the gettext domain, and GNOME Shell's extension classes set up translations from it. `make pack` compiles `po/` into `locale/` in the zip. The language follows the session (ADR 0002).

## How it is tested

- `npm run lint`: Prettier and ESLint with zero warnings.
- `npm test`: unit tests of the pure modules with 100 % coverage; a test that every string has a German translation; a design audit of the strings; the cursor theme test; a test that `metadata.json` has no `version`.
- `npm run test:shell`: a headless GNOME Shell in a sandbox with its own home folder, runtime folder, D-Bus session and settings. It installs the built zip, enables the extension, presses the shortcut, checks the cursor theme after each step, disables the extension during drawing mode and checks the cursor comes back, enables it again, records a shortcut in the preferences, and checks the Shell log for errors. It takes screenshots in English and German, light and dark.
- `npm run test:shell:fedora`: the same smoke test in Fedora containers, one per GNOME release in `shell-version` (Fedora 39 ships GNOME 45, each later release the next one). Mock system services stand in for logind, UPower and NetworkManager, as in GNOME's own CI.

For 1.0.4 the smoke test passed every check on each release `shell-version` lists: GNOME Shell 45.10, 46.10, 47.10, 48.8, 49.10 and 50.6 in Fedora 39 to 44 containers, and 51 directly. That covers both paths of the version check: `show(-1, …)` on 45 to 48 and `showAll()` from 49 on. Releases before 1.0.4 listed 45 to 50 by reading the APIs only.

## The review guidelines, rule by rule

From gjs.guide, "Review Guidelines".

| Rule | How the code meets it |
|---|---|
| Only use initialization for static resources | No constructor in the extension class; module top levels hold constants only. Everything is created in `enable()`. |
| Destroy all objects | `disable()` destroys the indicator; its `destroy()` destroys the Quick Settings toggle, and the top bar icon goes with the indicator. |
| Disconnect all signals | The Shell side connects with `connectObject` and the indicator as owner, so destroying it disconnects them. The shortcut is removed. In the preferences, the two settings handlers are disconnected when their rows are destroyed. |
| Remove main loop sources | None are added. |
| Do not use deprecated modules | No `ByteArray`, `Lang` or `Mainloop`. |
| Do not import GTK libraries in GNOME Shell | The Shell files import `Gio`, `GLib`, `GObject`, `Meta`, `Shell` and Shell's own modules only. |
| Do not import GNOME Shell libraries in Preferences | `prefs.js` and `shortcut/row.js` import `Adw`, `Gdk`, `Gio`, `GObject` and `Gtk` only. |
| Avoid interfering with the extension system | It does not touch other extensions. |
| Code must not be obfuscated | Plain ES modules, formatted by Prettier (ADR 0004). |
| No excessive logging | One `console.error`, only when copying the theme fails. |
| Do not force dispose a GObject | No `run_dispose()`. |
| Scripts and binaries | None. The cursor files are images, checked by a test. |
| Clipboard access must be declared | No clipboard access. |
| Privileged subprocess | No subprocess at all. |
| Extensions must be functional | The smoke test checks every function on each GNOME Shell release in `shell-version`, 45 to 51 (see "How it is tested"). |
| Extensions must not be AI-generated | Coding agents wrote the code under my direction and my project rules, and I review it, answer for it and maintain it (ADR 0007). The rule's signs are checked: no unnecessary code (one `try`/`catch` with a reason, two checks for missing values with a reason), one code style (Prettier, ESLint), only APIs that run in the smoke test on every listed release, and comments that say why, not prompts. |
| `metadata.json` must be well-formed | `name`, `description`, `uuid` on my domain (`fyychs.org`), `shell-version` 45 to 51 (stable releases), `url` to the repository, `gettext-domain`, `settings-schema`, `version-name`. No `version` (set by the site), no `session-modes` (normal session only), no `donations`. |
| Session modes | Normal session only; it is disabled on the lock screen. |
| GSettings schemas | Id `org.gnome.shell.extensions.drawing-mode-toggle`, path `/org/gnome/shell/extensions/drawing-mode-toggle/`, file named after the id, the XML in the zip. |
| Do not use telemetry tools | No network access at all. |
| Code of Conduct, political statements | Nothing in the texts, icons or screenshots touches them. |
| Licensing | MIT, which is GPL-compatible. No code from another extension. |
| Copyrights and trademarks | Chromium, Electron and Wayland are named only to say what the extension works around. The icons are GNOME's own, used by name, not bundled. |
| Don't include unnecessary files (recommendation) | The zip holds the JavaScript, `metadata.json`, the schema XML, the cursor theme and the compiled translations; no build scripts, `.po` files or tests. |
| Use a linter (recommendation) | ESLint, zero warnings, in `npm run lint`. |
| UI design (recommendation) | libadwaita's preference rows and groups, following the GNOME HIG (ADR 0001). |

The gjs.guide best practices (from "An Open Letter to AI for Generating GNOME Shell Extensions", 2026) add a few points the code also follows: GObject subclasses use `constructor()`; no `try`/`catch` around calls that cannot throw; no optional chaining for values that are always there; no lifecycle flags such as `_enabled`; `super.destroy()` comes last; `enable()` and `disable()` sit next to each other; the settings come from `"settings-schema"` and `this.getSettings()`. Two differ on purpose:

- **One GNOME Shell version.** The extension supports 45 to 51 with one version check, for the on-screen display.
- **Separate folders per process.** Files are grouped by feature: `drawing/` (Shell and pure) and `shortcut/` (preferences and pure). Each file's first comment says which process it runs in, and the pure modules import nothing from GNOME.

## Questions a reviewer may ask

- **Why change a desktop-wide setting?** The stray cursor comes from the applications, so a setting all applications read is the one place that reaches them all. It is put back when drawing mode ends, when the extension is disabled, and at every screen lock.
- **Why not hide the pointer in the compositor** (Mutter's `CursorTracker.set_pointer_visible`)? I tried it, and it did not hide the cursor under the stylus. The cursor theme reaches the cursor images the applications load, which is why the extension switches it (ADR 0008).
- **Why copy files into the home folder, and why keep them?** See "What it writes".
- **Why the version check for `showAll`?** See "Checks for things that may be missing".
- **Was it written with AI?** Yes, by coding agents under my direction. I review and maintain it; this tour is part of that.
