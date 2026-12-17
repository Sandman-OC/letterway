import { SHAPES } from '../letters/shapes.ts';
import { VICTORIAN_LETTERS } from '../letters/victorian.ts';
import { starsFor, type Progress } from '../play/stars.ts';

/** How grown a character's plant is. */
export type PlantStage = 'sprout' | 'flower' | 'big-flower';

/**
 * Finished tracings a plant needs for each stage, from the plan for new
 * letter-writing games: a sprout at 1 tracing, a flower at 3, a big flower at 10.
 */
export const STAGE_AT: Readonly<Record<PlantStage, number>> = { sprout: 1, flower: 3, 'big-flower': 10 };

/** The stage `traced` finished tracings grow; null before the first. */
export function stageFor(traced: number): PlantStage | null {
  if (traced >= STAGE_AT['big-flower']) return 'big-flower';
  if (traced >= STAGE_AT.flower) return 'flower';
  if (traced >= STAGE_AT.sprout) return 'sprout';
  return null;
}

export interface Plant {
  char: string;
  traced: number;
  stage: PlantStage;
}

// The garden's beds in the order the home screen lists them. Words are left
// out: a plant stands for one character, and a word's tracing is counted for
// the word, not for its letters.
const ORDER: readonly string[] = [
  ...VICTORIAN_LETTERS.filter((l) => l.kind === 'lower').map((l) => l.char),
  ...VICTORIAN_LETTERS.filter((l) => l.kind === 'capital').map((l) => l.char),
  ...VICTORIAN_LETTERS.filter((l) => l.kind === 'numeral').map((l) => l.char),
  ...SHAPES.map((s) => s.char),
];

/** One plant for each character traced at least once, read from the saved progress counts. */
export function gardenPlants(progress: Progress): Plant[] {
  const plants: Plant[] = [];
  for (const char of ORDER) {
    const { traced } = starsFor(progress, char);
    const stage = stageFor(traced);
    if (stage) plants.push({ char, traced, stage });
  }
  return plants;
}

/**
 * A plant's petal colour: one per letter, shared by its lower case and
 * capital, spread round the colour wheel by the golden angle so letters next
 * to each other never look alike.
 */
export function plantColour(char: string): string {
  const key = /^[a-zA-Z]$/.test(char) ? char.toLowerCase() : char;
  const index = Math.max(0, ORDER.indexOf(key));
  return `hsl(${Math.round((index * 137.5) % 360)} 78% 62%)`;
}
