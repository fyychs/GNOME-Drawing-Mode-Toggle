// The bundled cursor theme is binary, so a test says what it holds: every file in icons/transparent/cursors is an
// Xcursor file (the format libXcursor reads) whose every image is fully transparent. One image under all the cursor
// names apps ask for; a name missing from the theme would fall back to a visible cursor.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { it } from 'node:test';

const folder = new URL('../../icons/transparent/cursors/', import.meta.url);
const IMAGE_TYPE = 0xfffd0002;

/** The images of an Xcursor file as {width, height, pixels}, read from its table of contents. */
function xcursorImages(data) {
  assert.equal(data.toString('latin1', 0, 4), 'Xcur', 'Xcursor magic');
  const entries = data.readUInt32LE(12);
  const images = [];
  for (let i = 0; i < entries; i++) {
    const type = data.readUInt32LE(16 + 12 * i);
    const position = data.readUInt32LE(24 + 12 * i);
    if (type !== IMAGE_TYPE) continue;
    const width = data.readUInt32LE(position + 16);
    const height = data.readUInt32LE(position + 20);
    images.push({ width, height, pixels: data.subarray(position + 36, position + 36 + 4 * width * height) });
  }
  return images;
}

// The cursor names of the freedesktop cursor specification, which are CSS's, plus the drag-and-drop names GTK asks for.
const STANDARD_NAMES = [
  'default', 'context-menu', 'help', 'pointer', 'progress', 'wait', 'cell', 'crosshair', 'text', 'vertical-text',
  'alias', 'copy', 'move', 'no-drop', 'not-allowed', 'grab', 'grabbing', 'all-scroll', 'col-resize', 'row-resize',
  'n-resize', 'e-resize', 's-resize', 'w-resize', 'ne-resize', 'nw-resize', 'se-resize', 'sw-resize', 'ew-resize',
  'ns-resize', 'nesw-resize', 'nwse-resize', 'zoom-in', 'zoom-out', 'dnd-none', 'dnd-ask', 'dnd-copy', 'dnd-link',
  'dnd-move', 'left_ptr',
];

it('holds every standard cursor name, each a fully transparent Xcursor image', () => {
  const names = readdirSync(folder);
  for (const name of STANDARD_NAMES) assert.ok(names.includes(name), `${name} is missing`);
  for (const name of names) {
    const images = xcursorImages(readFileSync(new URL(name, folder)));
    assert.ok(images.length > 0, `${name} has no image`);
    for (const { width, height, pixels } of images) {
      assert.equal(pixels.length, 4 * width * height, `${name} is cut short`);
      // ARGB, little-endian: the alpha byte is the fourth of every pixel.
      for (let p = 3; p < pixels.length; p += 4) assert.equal(pixels[p], 0, `${name} has a visible pixel`);
    }
  }
});
