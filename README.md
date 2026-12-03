# Drawing Mode Toggle

A GNOME Shell extension that hides the mouse cursor while you draw with a stylus.

On Wayland, Chromium, and with it every Electron app, shows the system cursor as soon as the pen touches the screen, even when the page or app has hidden it with CSS `cursor: none` ([Chromium issue 447172706](https://issues.chromium.org/issues/447172706)). Chromium 160 fixes it, with its stable release planned for January 2027; Electron apps follow when they update to an Electron built on it. Until then, drawing mode switches the desktop's cursor theme to a transparent one and brings your own theme back when it ends.

![GNOME 45 to 51](https://img.shields.io/badge/GNOME-45%20to%2051-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## What it adds

- A **Drawing Mode** tile in Quick Settings; its subtitle says whether the cursor is hidden.
- A tablet icon in the top bar while drawing mode is on (can be turned off).
- A shortcut that works anywhere on the desktop, `Ctrl+Alt+D` by default.
- A transparent cursor theme, copied to `~/.local/share/icons/transparent` the first time the extension starts.

The extension follows your session's language; it speaks English and German.

## Installation

Releases are published on [extensions.gnome.org](https://extensions.gnome.org), from where the GNOME Extensions website and Extension Manager install and update them. Until the first release has passed review there, or to run the latest source, install from source:

```bash
git clone https://github.com/fyychs/GNOME-Drawing-Mode-Toggle.git
cd GNOME-Drawing-Mode-Toggle
make install
```

`make install` builds the extension into `dist/` and installs it for your user. On Wayland, log out and back in, then enable it:

```bash
gnome-extensions enable drawing-mode-toggle@fyychs.org
```

`make pack` builds the zip alone, and `gnome-extensions install` installs it on another computer. To update, run `git pull` and `make install` again, then log out and back in.

### Coming from version 1.0.0

Version 1.0.0 had the id `drawing-mode-toggle@fyychs.github.com`. GNOME sees the new id as a different extension, so remove the old one first:

```bash
gnome-extensions uninstall drawing-mode-toggle@fyychs.github.com
```

Your shortcut and your settings stay.

## Settings

Open the extension's preferences in the Extensions app or Extension Manager:

- **Show an icon in the top bar** while drawing mode is on.
- **Cursor theme after drawing mode** shows the theme that comes back; it follows the theme you choose in GNOME.
- **Shortcut**: select the row and press the new combination; Esc cancels, Backspace removes it.

The same settings from a terminal:

```bash
gsettings set org.gnome.shell.extensions.drawing-mode-toggle toggle-shortcut "['<Control><Alt>d']"
gsettings set org.gnome.shell.extensions.drawing-mode-toggle show-indicator true
```

## Uninstall

```bash
make uninstall
```

The extension brings the cursor back when it is disabled or removed during drawing mode.

The transparent cursor theme stays in `~/.local/share/icons/transparent`, where the extension copied it the first time it started; delete that folder if you no longer need it.

## Development

Node.js 22 or later for the tools, then `npm ci`, `npm run lint` and `npm test`. `npm run test:shell` runs a headless GNOME Shell in a sandbox with its own home and settings, checks the extension there and saves screenshots; it never touches your own session.
