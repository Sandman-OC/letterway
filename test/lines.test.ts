// Dotted thirds and the trace view's zoom, as asked: "Top line will now be a
// blue staggered lines, filling underneath will be an incredibly light blue
// filling, the second line down will be a green staggered line with a
// incredibly light green filler underneath for that third, the line underneath
// that will be a dark green bold line, and underneath it will be a light brown
// filling underneath, and the bottom line will be brown staggered lines", and
// "Want letter sizes to be much bigger. Happy to zoom into the lines,
// practically cropping out parts of the lines not being used (e.g., n will only
// cover the light green space". The colours are the ones approved on the plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleStroke } from '../src/engine/geometry.ts';
import { findLetter, type CharacterDef } from '../src/letters/victorian.ts';
import { findWord } from '../src/letters/words.ts';
import { DOTTED_THIRDS, FILL_STRENGTH, fillColour, thirdsWindow } from '../src/ui/writingLines.ts';

test('dotted thirds: blue dashed top, green dashed body line, bold dark green baseline, brown dashed bottom', () => {
  assert.deepEqual(
    DOTTED_THIRDS.lines.map((l) => [l.y, l.colour, l.bold ? 'bold' : 'dashed']),
    [
      [2, '#3f7fd0', 'dashed'],
      [1, '#43a556', 'dashed'],
      [0, '#1f6a33', 'bold'],
      [-1, '#8a5a2e', 'dashed'],
    ],
  );
  assert.ok(DOTTED_THIRDS.screen.boldWidth > DOTTED_THIRDS.screen.lineWidth, 'the baseline is bolder on screen');
  assert.ok(DOTTED_THIRDS.print.boldWidth > DOTTED_THIRDS.print.lineWidth, 'and in print');
});

test('dotted thirds fill light blue under the top line, light green under the body line and light brown under the baseline', () => {
  assert.deepEqual(
    DOTTED_THIRDS.fills.map((f) => [f.top, f.bottom, f.colour]),
    [
      [2, 1, '#eef5fd'],
      [1, 0, '#eef8ec'],
      [0, -1, '#f3e6d2'],
    ],
  );
});

// Later: "I want the colour fills darker, so there's more contrast and the
// path to write is clearer ... Feel free to make all this customisable". The
// trace view's Colour fills draw each third two (Medium) or three (Dark) times
// as far from white as the light fills above; Light keeps them.
test('Colour fills: Light keeps the light fills, Medium and Dark take each two and three times as far from white', () => {
  const at = (strength: keyof typeof FILL_STRENGTH) => DOTTED_THIRDS.fills.map((f) => fillColour(f.colour, FILL_STRENGTH[strength]));
  assert.deepEqual(at('light'), ['#eef5fd', '#eef8ec', '#f3e6d2']);
  assert.deepEqual(at('medium'), ['#ddebfb', '#ddf1d9', '#e7cda5']);
  assert.deepEqual(at('dark'), ['#cce1f9', '#cceac6', '#dbb478']);
});

const ys = (c: Pick<CharacterDef, 'strokes'>) => c.strokes.flatMap((s) => sampleStroke(s).points.map((p) => p.y));
const windowOf = (char: string) => {
  const letter = findLetter(char);
  assert.ok(letter, char);
  return thirdsWindow(ys(letter));
};

test('the trace view shows the thirds a letter uses plus 0.3 above and below, never more than the whole box', () => {
  // n lies in the body third only.
  assert.deepEqual(windowOf('n'), { top: 1.3, bottom: -0.3 });
  // b reaches the ascender line, capital A 1.8 into the ascender third, and g the
  // descender line, where the box's own bottom, -1.2, is the limit.
  assert.deepEqual(windowOf('b'), { top: 2.3, bottom: -0.3 });
  assert.deepEqual(windowOf('g'), { top: 1.3, bottom: -1.2 });
  assert.deepEqual(windowOf('A'), { top: 2.3, bottom: -0.3 });
  // f uses all three thirds: the box it had before, 2.3 to -1.2.
  assert.deepEqual(windowOf('f'), { top: 2.3, bottom: -1.2 });
  // A word takes in every letter: "dog" has d's ascender and g's descender, "man" neither.
  const word = (text: string) => {
    const w = findWord(text);
    assert.ok(w, text);
    return thirdsWindow(ys(w));
  };
  assert.deepEqual(word('dog'), { top: 2.3, bottom: -1.2 });
  assert.deepEqual(word('man'), { top: 1.3, bottom: -0.3 });
});
