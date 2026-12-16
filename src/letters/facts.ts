import type { CharacterKind, LetterVariant } from './victorian.ts';

/** One row of a table in docs/victoria-letters.md. */
export interface FactsRow {
  char: string;
  strokes: number;
  /** The row's other columns, headed by the table's own headings. */
  facts: { heading: string; text: string }[];
}

export type FactsSection = 'lower' | 'capital' | 'numeral' | 'left' | 'joined';

const SECTION_HEADINGS: Record<FactsSection, string> = {
  lower: 'Lower case, unjoined',
  capital: 'Capitals',
  numeral: 'Numerals',
  left: 'Left-handed formations',
  joined: 'Joined writing',
};

const clean = (cell: string) => cell.replace(/\*\*/g, '').replace(/`/g, '').trim();

/**
 * Reads the per-character tables out of the facts document, so the check
 * screen shows the OT the document's own words and the tests compare the
 * stroke data with it.
 */
export function parseFacts(markdown: string): Record<FactsSection, Map<string, FactsRow>> {
  const out = {} as Record<FactsSection, Map<string, FactsRow>>;
  const sections = markdown.split(/^## /m);
  for (const [key, heading] of Object.entries(SECTION_HEADINGS) as [FactsSection, string][]) {
    const body = sections.find((s) => s.startsWith(heading));
    if (!body) throw new Error(`victoria-letters.md has no "${heading}" section`);
    const rows = body.split('\n').filter((line) => line.startsWith('|'));
    const headings = (rows[0] ?? '').split('|').slice(1, -1).map(clean);
    const table = new Map<string, FactsRow>();
    for (const line of rows.slice(2)) {
      const cells = line.split('|').slice(1, -1).map(clean);
      const [char, strokes, ...rest] = cells;
      if (!char || !strokes) continue;
      table.set(char, {
        char,
        strokes: Number(strokes),
        facts: rest.map((text, i) => ({ heading: headings[i + 2] ?? '', text })),
      });
    }
    out[key] = table;
  }
  return out;
}

/**
 * The row the OT checks a character against in a given form and hand: the
 * left-handed row where the guide has one, the joined row for a joined
 * lower-case letter, otherwise the unjoined row.
 */
export function factsFor(
  facts: Record<FactsSection, Map<string, FactsRow>>,
  char: string,
  kind: CharacterKind,
  variant: LetterVariant,
): FactsRow[] {
  const base = facts[kind].get(char);
  const rows: FactsRow[] = [];
  const left = variant.hand === 'left' ? facts.left.get(char) : undefined;
  rows.push(left ?? base!);
  if (variant.form === 'joined' && kind === 'lower') rows.push(facts.joined.get(char)!);
  return rows.filter(Boolean);
}

/** One row of the facts document's "Joins between letters" table: a kind of join. */
export interface JoinRow {
  /** Two letters joined this way, which the OT checks the row against. */
  example: string;
  /** The exit's name, as "Diagonal exit", "Horizontal exit" or "Tail". */
  exit: string;
  /** The letters each side of the join, as the row lists them. */
  from: string[];
  into: string[];
  how: string;
}

/** Reads the kinds of join out of the facts document. */
export function parseJoins(markdown: string): JoinRow[] {
  const body = markdown.split(/^## /m).find((s) => s.startsWith('Joins between letters'));
  if (!body) throw new Error('victoria-letters.md has no "Joins between letters" section');
  const letters = (cell: string) => (cell.match(/\b[a-z]\b/g) ?? []);
  return body
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) => {
      const [example, from, into, how] = line.split('|').slice(1, -1).map(clean) as [string, string, string, string];
      const [exit, list] = from.split(':') as [string, string];
      return { example, exit: exit.trim(), from: letters(list), into: into === 'any letter' ? [] : letters(into), how };
    });
}
