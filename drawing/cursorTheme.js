// Which cursor theme drawing mode sets and which one it brings back. Pure: no GNOME import, so Node's test runner
// checks every decision (tests/drawing/cursorTheme.test.js); drawing/indicator.js applies the results.

/** The bundled theme whose cursors are empty images (icons/transparent). */
export const TRANSPARENT_THEME = 'transparent';

/** GNOME's own cursor theme, the last resort when neither a saved nor a default theme is usable. */
export const FALLBACK_THEME = 'Adwaita';

/** Whether drawing mode is on: the desktop's cursor theme is the transparent one. */
export function isDrawingMode(currentTheme) {
  return currentTheme === TRANSPARENT_THEME;
}

/**
 * The theme to remember while drawing mode is off, so that turning it off later brings this one back; null when the
 * current theme says nothing about the person's choice (empty, or the transparent theme itself).
 */
export function themeToRemember(currentTheme) {
  return isPersonalTheme(currentTheme) ? currentTheme : null;
}

/**
 * The theme drawing mode brings back: the one saved before it started, else the desktop's default, else Adwaita. A
 * saved or default "transparent" never counts, or drawing mode could never end.
 */
export function themeToRestore(savedTheme, defaultTheme) {
  if (isPersonalTheme(savedTheme)) return savedTheme;
  if (isPersonalTheme(defaultTheme)) return defaultTheme;
  return FALLBACK_THEME;
}

/**
 * What one press of the toggle or the shortcut does. Turning drawing mode on saves the current theme and sets the
 * transparent one; turning it off sets the theme to restore. Without the transparent theme on disk, turning it on
 * would set a theme that does not exist and leave the cursor visible, so the caller gets an expected failure instead.
 *
 * @param {{current: string, saved: string, systemDefault: string, transparentInstalled: boolean}} state
 * @returns {{kind: 'switch', theme: string, save: string | null} | {kind: 'transparent-missing'}}
 */
export function toggle({ current, saved, systemDefault, transparentInstalled }) {
  if (isDrawingMode(current)) return { kind: 'switch', theme: themeToRestore(saved, systemDefault), save: null };
  if (!transparentInstalled) return { kind: 'transparent-missing' };
  return { kind: 'switch', theme: TRANSPARENT_THEME, save: themeToRemember(current) };
}

function isPersonalTheme(theme) {
  return typeof theme === 'string' && theme !== '' && theme !== TRANSPARENT_THEME;
}
