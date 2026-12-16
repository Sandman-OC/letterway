// Joined words (PLAN.md piece 11, "Joins between letters, joined word
// tracing"): each join must match the facts document's "Joins between
// letters", read from the guide's joined charts. Expected values are typed
// from that section's rules, not from the stroke data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sampleStroke, type Point, type StrokeDef } from '../src/engine/geometry.ts';
import { Tracer, type TraceEvent } from '../src/engine/tracer.ts';
import { parseJoins } from '../src/letters/facts.ts';
import { entryOf, exitOf, lettersWithEntry, lettersWithExit } from '../src/letters/joins.ts';
import { findLetter } from '../src/letters/victorian.ts';
import { findWord } from '../src/letters/words.ts';
import { AttemptRecorder } from '../src/reports/attempt.ts';

const JOINS = parseJoins(readFileSync(join(import.meta.dirname, '..', 'docs', 'victoria-letters.md'), 'utf8'));
const JOINED = { form: 'joined', hand: 'right' } as const;

const end = (s: StrokeDef): Point => s.segments[s.segments.length - 1]!.to;
const near = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-9;

test('every exit and entry the facts document lists is the one the joins are built from', () => {
  const exits = { 'Diagonal exit': 'diagonal', 'Horizontal exit': 'horizontal', Tail: 'lift' } as const;
  const entries = new Map<string, string[]>();
  for (const row of JOINS) {
    const kind = exits[row.exit as keyof typeof exits];
    assert.ok(kind, `${row.example}: unknown exit "${row.exit}"`);
    assert.deepEqual(lettersWithExit(kind), row.from, `${row.example}: letters with a ${row.exit.toLowerCase()}`);
    assert.ok(row.from.includes(row.example[0]!), `${row.example}: its first letter has that exit`);
    if (row.into.length > 0) {
      assert.ok(row.into.includes(row.example[1]!), `${row.example}: its second letter has that entry`);
      entries.set(row.into.join(' '), row.into);
    }
  }
  // Six kinds of entry, from each joining exit, and every lower-case letter in one of them.
  assert.equal(JOINS.length, 13);
  assert.equal(entries.size, 6);
  for (const into of entries.values()) assert.deepEqual(lettersWithEntry(entryOf(into[0]!)!), into);
  assert.equal([...entries.values()].flat().length, 26);
});

test("a joined letter's first stroke starts at the end of the letter before's exit", () => {
  // Diagonal exits (c, a, h, u, l) and horizontal exits (o, w, v, b, r).
  for (const pair of ['ca', 'lu', 'al', 'he', 'am', 'us', 'oa', 'wi', 'ol', 've', 'on', 'os', 'bc', 'ri']) {
    const word = findWord(pair, JOINED)!;
    const first = findLetter(pair[0]!)!.strokes.length;
    assert.ok(near(word.strokes[first]!.start, end(word.strokes[first - 1]!)), `${pair}: the join starts at the exit`);
    assert.equal(word.strokes[first]!.joined, true, `${pair}: written on without lifting`);
  }
});

test('a horizontal exit joins along the body top; a diagonal exit joins from low down', () => {
  for (const pair of ['oa', 'wi', 'bc', 'ou', 'vi']) {
    const word = findWord(pair, JOINED)!;
    const join = word.strokes[1]!;
    assert.ok(Math.abs(join.start.y - 1) <= 0.1, `${pair}: join leaves at the body top, got y=${join.start.y}`);
    if (pair[1] !== 'a' && pair[1] !== 'c') {
      const to = (join.segments[0] as { to: Point }).to;
      assert.ok(Math.abs(to.y - 1) <= 0.1, `${pair}: and runs along it, got y=${to.y}`);
    }
  }
  for (const pair of ['ca', 'lu', 'he']) {
    const join = findWord(pair, JOINED)!.strokes[1]!;
    assert.ok(join.start.y < 0.5, `${pair}: join leaves below the middle of the body, got y=${join.start.y}`);
  }
});

test('after a tail, a capital or a numeral the pen lifts and the next letter starts as on its own', () => {
  for (const text of ['gu', 'ju', 'qu', 'yo', 'zo', 'Sa', '4a']) {
    const word = findWord(text, JOINED)!;
    const own = findLetter(text[1]!)!.strokes[0]!;
    const placed = word.strokes[findLetter(text[0]!)!.strokes.length]!;
    assert.notEqual(placed.joined, true, `${text}: ${text[1]} is not written on from the letter before`);
    assert.equal(placed.start.y, own.start.y, `${text}: ${text[1]} starts at its own start`);
    assert.equal(placed.segments.length, own.segments.length, `${text}: ${text[1]} has no entry`);
  }
});

test('the first letter of a joined word has no entry', () => {
  for (const text of ['bowl', 'cat', 'sing']) {
    const word = findWord(text, JOINED)!;
    const own = findLetter(text[0]!)!.strokes[0]!;
    assert.equal(word.strokes[0]!.segments.length, own.segments.length, text);
    assert.equal(word.strokes[0]!.start.y, own.start.y, text);
  }
});

test("i's dot comes before the join, which leaves from the stem's exit", () => {
  const word = findWord('in', JOINED)!;
  // i's stem, its dot, then n's join.
  assert.equal(word.strokes.length, 3);
  assert.ok(near(word.strokes[2]!.start, end(word.strokes[0]!)), 'join leaves from the stem');
  assert.notEqual(word.strokes[2]!.joined, true, 'the hand comes back from the dot');
});

test('left-handed: t joins from its stem after its bar, f does not join, o joins from its exit stroke', () => {
  const left = { form: 'joined', hand: 'left' } as const;
  assert.deepEqual(exitOf('t', 'left', 2), { kind: 'diagonal', stroke: 0 });
  assert.deepEqual(exitOf('f', 'left', 2)?.kind, 'lift');
  const tu = findWord('tu', left)!;
  assert.ok(near(tu.strokes[2]!.start, end(tu.strokes[0]!)), 'tu: join leaves the stem');
  const fu = findWord('fu', left)!;
  assert.equal(fu.strokes[2]!.segments.length, findLetter('u')!.strokes[0]!.segments.length, 'fu: u has no entry');
  const ou = findWord('ou', left)!;
  assert.ok(near(ou.strokes[2]!.start, end(ou.strokes[1]!)), "ou: join leaves o's horizontal exit stroke");
  assert.equal(ou.strokes[2]!.joined, true);
});

test('m after a horizontal exit is joined at its first downstroke, and the rest of m is unchanged', () => {
  const own = sampleStroke(findLetter('m')!.strokes[0]!).points;
  const placed = findWord('om', JOINED)!.strokes[1]!;
  // The join runs along the body top, not down to the rounded entry's start about halfway up.
  assert.ok((placed.segments[0] as { to: Point }).to.y > 0.85, 'join meets m at the body top');
  const m = sampleStroke({ start: (placed.segments[0] as { to: Point }).to, segments: placed.segments.slice(1) }).points;
  const tail = own.slice(own.length - m.length);
  const dx = m[0]!.x - tail[0]!.x;
  m.forEach((p, i) => assert.ok(Math.abs(p.x - dx - tail[i]!.x) < 0.02 && Math.abs(p.y - tail[i]!.y) < 0.02, `point ${i}`));
});

/** A hand that keeps its pen down from the first start dot along every stroke it can carry on into. */
function traceWithoutLifting(t: Tracer): TraceEvent[] {
  const events: TraceEvent[] = [...t.down(t.stroke!.points[0]!)];
  while (t.phase === 'drawing') {
    const s = t.stroke!;
    const before = t.strokeIndex;
    for (let i = 3; i < s.points.length && t.strokeIndex === before; i += 3) events.push(...t.move(s.points[i]!));
    if (t.strokeIndex === before) events.push(...t.move(s.points[s.points.length - 1]!));
  }
  return events;
}

test('a joined word is traced in one touch where it is joined, and needs a lift where it is not', () => {
  for (const pathWidth of ['wide', 'thin'] as const) {
    for (const easyKeys of [false, true]) {
      const t = new Tracer(findWord('bowl', JOINED)!, { pathWidth, offPath: 'stay', easyKeys });
      const events = traceWithoutLifting(t);
      assert.ok(t.done, `bowl (${pathWidth}, easy ${easyKeys}): finished in one touch`);
      assert.equal(events.filter((e) => e.type === 'off-path').length, 0);
      assert.deepEqual(
        events.filter((e) => e.type === 'started').map((e) => e.type === 'started' && e.joined === true),
        [false, true, true, true],
      );
    }
  }
  // Unjoined, the same hand stops at b's end dot.
  const unjoined = new Tracer(findWord('bowl')!, { pathWidth: 'wide', offPath: 'stay' });
  traceWithoutLifting(unjoined);
  assert.equal(unjoined.strokeIndex, 1);
  assert.equal(unjoined.phase, 'waiting');
});

test("a touch that runs on through a join is kept as one line per stroke, so a replay's key names each", () => {
  const rec = new AttemptRecorder();
  rec.down(0, 1, 1000, 0, true);
  rec.move(0.5, 1, 1040);
  rec.carryOn(1);
  rec.move(1, 1.5, 1080);
  rec.up(1, 2, 1120);
  assert.deepEqual(
    rec.lines.map((l) => [l.stroke, l.counted, l.points]),
    [
      [0, true, [0, 1, 0, 0.5, 1, 40]],
      [1, true, [0.5, 1, 40, 1, 1.5, 80, 1, 2, 120]],
    ],
  );
});
