# Changelog

Every release raises PATCH. MINOR and MAJOR change only by a deliberate decision.

## 1.0.5 (2026-12-03)

- The description says what happens: on Wayland, Chromium and Electron apps show the cursor as soon as the pen touches the screen, even when the app hides it.
- The README cites the right Chromium issue, 447172706, which Chromium 160 fixes; the two issues cited before were unrelated bugs.
- The extension itself is unchanged.

## 1.0.4 (2026-12-02)

- Tested on every GNOME release it lists: the smoke test passed on GNOME 45, 46, 47, 48, 49 and 50 in Fedora 39 to 44 containers, and on GNOME 51. Until now, 45 to 50 were listed because the APIs exist there, without a test run. The extension itself is unchanged.

## 1.0.3 (2026-12-02)

- The transparent cursor theme also covers the `grab` cursor name, for new installs; an existing copy falls back to `openhand` and `hand2`, which it has.
- The code follows the extensions.gnome.org review guidelines and their best practices, ready for the first upload; `metadata.json` no longer carries the integer `version`, which the site sets.

## 1.0.2 (2026-12-02)

- The extension's description says what it does and why, in calm words.

## 1.0.1 (2026-12-02)

- New id `drawing-mode-toggle@fyychs.org` (ADR 0003). Remove 1.0.0 first with `gnome-extensions uninstall drawing-mode-toggle@fyychs.github.com`; the settings stay.
- German, following the session's language.
- The shortcut is recorded in its row in the preferences instead of a separate window.
- The preferences say what drawing mode changes and which cursor theme comes back.
- The preferences window opens tall enough to show every row in German.
- The on-screen message appears on every monitor on GNOME 45 to 48, not only the first.
- When the transparent cursor theme cannot be installed, the tile says so instead of switching to a theme that does not exist.

## 1.0.0 (2026-11-01)

- First release: Quick Settings tile, top bar icon, shortcut, bundled transparent cursor theme.
