# 0008: Hide the cursor by switching the cursor theme

- **Status:** accepted, 2026-12-02 (records the approach the extension has taken since 1.0.0); context corrected 2026-12-03, as the issue numbers cited at first belonged to unrelated bugs
- **Context:** On Wayland, Chromium, and with it every Electron app, shows the system cursor as soon as a stylus touches the screen, even when the page or app has hidden it with CSS `cursor: none` (Chromium issue 447172706). A tablet tool has a cursor of its own, separate from the mouse's; Chromium set it to the default shape when the pen came into range and never changed it. Chromium 160 fixes this (commit 811f9ef8b1, "[Wayland] Apply the window cursor to tablet tools", 2026-11-19), with its stable release planned for January 2027; Electron apps follow when they move to an Electron built on it. Until then, GNOME offers two ways to hide the cursor:
  - Mutter can hide the pointer in the compositor (`CursorTracker.set_pointer_visible(false)`). Tried by hand, it did not hide the cursor under the stylus.
  - The desktop's cursor theme (`org.gnome.desktop.interface cursor-theme`) names the theme from which the compositor and the applications load their cursor images. A theme whose cursors are transparent hides them all.
- **Decision:** We will hide the cursor by switching the cursor theme to a bundled transparent one, and switch back to the person's own theme when drawing mode ends.
- **Consequences:**
  - The extension changes a desktop-wide setting, so it puts it back on every way out: turning drawing mode off, disabling the extension, and the lock screen, where GNOME Shell disables it.
  - It copies the transparent theme into `~/.local/share/icons`, because cursor themes are found only in the icon search path.
  - If GNOME Shell crashes during drawing mode, the cursor stays hidden until drawing mode is turned off again or the setting is reset (`docs/CODE_TOUR.md` says how).
  - Once Chromium 160 is stable and the Electron apps in use have moved to it, the extension is no longer needed for them. The README then says so ("not needed with Chromium 160 or newer") instead of the extension being retired silently; whether and when is decided at that point.
