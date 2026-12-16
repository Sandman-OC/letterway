import { unknownLetters, WORD_MAX_LETTERS } from '../letters/words.ts';
import { newProfileId } from '../ot/model.ts';

/** A list of words the OT made, kept on the device and given to children. */
export interface WordList {
  id: string;
  name: string;
  /** In the order the OT typed them, each once. */
  words: string[];
}

export interface Rejected {
  word: string;
  reason: string;
}

export interface ParsedWords {
  words: string[];
  rejected: Rejected[];
}

/**
 * The words in text the OT typed or a file the OT imported: one word per line,
 * or separated by spaces, commas, semicolons or tabs, as a spreadsheet saves
 * them. Quotes around a word are dropped. Words with a character the
 * handwriting style has no letter for, or too long to trace, are rejected
 * with the reason; repeats are kept once.
 */
export function parseWords(text: string): ParsedWords {
  const words: string[] = [];
  const rejected: Rejected[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const word = raw.replace(/^["']+|["']+$/g, '');
    if (!word || words.includes(word) || rejected.some((r) => r.word === word)) continue;
    const unknown = unknownLetters(word);
    if (unknown.length > 0) rejected.push({ word, reason: `${unknown.join(' ')} cannot be traced` });
    else if ([...word].length > WORD_MAX_LETTERS) rejected.push({ word, reason: `longer than ${WORD_MAX_LETTERS} letters` });
    else words.push(word);
  }
  return { words, rejected };
}

export function newWordList(name: string, words: string[]): WordList {
  return { id: newProfileId(), name: name.trim(), words };
}

/** The storage key of the OT's recording of `word`. One recording serves the word in every list. */
export function recordingKey(word: string): string {
  return `recording:word:${word}`;
}

export function readRecordingKey(key: string): string | null {
  const m = /^recording:word:(.+)$/.exec(key);
  return m ? m[1]! : null;
}

/** The lists a child sees: those the OT gave them, in the OT's order of lists. */
export function listsFor(lists: WordList[], given: string[] | undefined): WordList[] {
  return lists.filter((l) => given?.includes(l.id));
}
