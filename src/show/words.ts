// Letter Show's word for each letter: what its scene acts out. Words start
// with the letter's usual sound, so i is igloo rather than ice cream.

export const SHOW_WORDS: Readonly<Record<string, string>> = {
  a: 'apple',
  b: 'bat',
  c: 'cake',
  d: 'drum',
  e: 'egg',
  f: 'frog',
  g: 'goal',
  h: 'helicopter',
  i: 'igloo',
  j: 'jelly',
  k: 'kangaroo',
  l: 'lion',
  m: 'monkey',
  n: 'nest',
  o: 'octopus',
  p: 'penguin',
  q: 'queen',
  r: 'rocket',
  s: 'snake',
  t: 'train',
  u: 'umbrella',
  v: 'volcano',
  w: 'whale',
  x: 'x-ray',
  y: 'yo-yo',
  z: 'zebra',
};

/** The scenes drawn so far. A letter with none plays the stand-in: the owl catches the child's picture. */
export type SceneId = 'apple' | 'xray' | 'stand-in' | BToMScene | NToZScene;

/** The scenes for b to m: each is named for its letter's word. */
type BToMScene = 'bat' | 'cake' | 'drum' | 'egg' | 'frog' | 'goal' | 'helicopter' | 'igloo' | 'jelly' | 'kangaroo' | 'lion' | 'monkey';

/** The scenes for n to z: each is named for its letter's word. */
type NToZScene = 'nest' | 'octopus' | 'penguin' | 'queen' | 'rocket' | 'snake' | 'train' | 'umbrella' | 'volcano' | 'whale' | 'yoyo' | 'zebra';

const DRAWN: Readonly<Record<string, SceneId>> = {
  a: 'apple',
  b: 'bat',
  c: 'cake',
  d: 'drum',
  e: 'egg',
  f: 'frog',
  g: 'goal',
  h: 'helicopter',
  i: 'igloo',
  j: 'jelly',
  k: 'kangaroo',
  l: 'lion',
  m: 'monkey',
  n: 'nest',
  o: 'octopus',
  p: 'penguin',
  q: 'queen',
  r: 'rocket',
  s: 'snake',
  t: 'train',
  u: 'umbrella',
  v: 'volcano',
  w: 'whale',
  x: 'xray',
  y: 'yoyo',
  z: 'zebra',
};

/** True for the characters Letter Show plays: the letters a to z and A to Z. */
export function isShowLetter(char: string): boolean {
  return /^[a-zA-Z]$/.test(char);
}

/** The word a letter's scene acts out; a capital shares its lower case letter's word. */
export function showWord(char: string): string {
  return SHOW_WORDS[char.toLowerCase()]!;
}

/** The scene a letter plays; a capital shares its lower case letter's scene. */
export function sceneFor(char: string): SceneId {
  return DRAWN[char.toLowerCase()] ?? 'stand-in';
}
