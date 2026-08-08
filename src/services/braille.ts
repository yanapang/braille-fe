import type { BrailleConversion } from "../types";

const BRAILLE_LETTERS: Record<string, string> = {
  a: "⠁",
  b: "⠃",
  c: "⠉",
  d: "⠙",
  e: "⠑",
  f: "⠋",
  g: "⠛",
  h: "⠓",
  i: "⠊",
  j: "⠚",
  k: "⠅",
  l: "⠇",
  m: "⠍",
  n: "⠝",
  o: "⠕",
  p: "⠏",
  q: "⠟",
  r: "⠗",
  s: "⠎",
  t: "⠞",
  u: "⠥",
  v: "⠧",
  w: "⠺",
  x: "⠭",
  y: "⠽",
  z: "⠵",
};

const DIGIT_TO_BRAILLE: Record<string, string> = {
  "1": BRAILLE_LETTERS.a,
  "2": BRAILLE_LETTERS.b,
  "3": BRAILLE_LETTERS.c,
  "4": BRAILLE_LETTERS.d,
  "5": BRAILLE_LETTERS.e,
  "6": BRAILLE_LETTERS.f,
  "7": BRAILLE_LETTERS.g,
  "8": BRAILLE_LETTERS.h,
  "9": BRAILLE_LETTERS.i,
  "0": BRAILLE_LETTERS.j,
};

const PUNCTUATION: Record<string, string> = {
  ",": "⠂",
  ";": "⠆",
  ":": "⠒",
  ".": "⠲",
  "!": "⠖",
  "?": "⠦",
  "-": "⠤",
  "'": "⠄",
  '"': "⠐⠶",
  "(": "⠐⠣",
  ")": "⠐⠜",
  "/": "⠌",
  "&": "⠯",
};

const WHOLE_WORD_CONTRACTIONS: Record<string, string> = {
  and: "⠯",
  for: "⠿",
  of: "⠷",
  the: "⠮",
  with: "⠾",
  child: "⠡",
  shall: "⠩",
  this: "⠹",
  which: "⠱",
  out: "⠳",
  still: "⠌",
  can: "⠉",
  do: "⠙",
  every: "⠑",
  from: "⠋",
  go: "⠛",
  have: "⠓",
  just: "⠚",
  knowledge: "⠅",
  like: "⠇",
  more: "⠍",
  not: "⠝",
  people: "⠏",
  quite: "⠟",
  rather: "⠗",
  so: "⠎",
  that: "⠞",
  us: "⠥",
  very: "⠧",
  it: "⠭",
  you: "⠽",
  as: "⠵",
};

const GROUPSIGNS: Array<[string, string]> = [
  ["character", "⠡⠜"],
  ["through", "⠹⠗⠳"],
  ["mother", "⠍⠐⠮"],
  ["where", "⠱⠻"],
  ["there", "⠮⠗"],
  ["these", "⠹⠑"],
  ["those", "⠹⠕"],
  ["with", "⠾"],
  ["the", "⠮"],
  ["and", "⠯"],
  ["for", "⠿"],
  ["ing", "⠬"],
  ["of", "⠷"],
  ["wh", "⠱"],
  ["th", "⠹"],
  ["ch", "⠡"],
  ["sh", "⠩"],
  ["gh", "⠣"],
  ["st", "⠌"],
  ["ed", "⠫"],
  ["er", "⠻"],
  ["ou", "⠳"],
  ["ow", "⠪"],
  ["ar", "⠜"],
];

const WORD_BOUNDARY = /^[A-Za-z]+$/;

function convertLetter(char: string): string {
  if (char === " ") {
    return " ";
  }

  if (DIGIT_TO_BRAILLE[char]) {
    return `⠼${DIGIT_TO_BRAILLE[char]}`;
  }

  if (PUNCTUATION[char]) {
    return PUNCTUATION[char];
  }

  const lower = char.toLowerCase();
  const base = BRAILLE_LETTERS[lower];
  if (!base) {
    return char;
  }

  return lower === char ? base : `⠠${base}`;
}

export function toGrade1Braille(input: string): string {
  const output: string[] = [];
  let inNumber = false;

  for (const char of input) {
    if (DIGIT_TO_BRAILLE[char]) {
      if (!inNumber) {
        output.push("⠼");
        inNumber = true;
      }
      output.push(DIGIT_TO_BRAILLE[char]);
      continue;
    }

    inNumber = false;
    output.push(convertLetter(char));
  }

  return output.join("");
}

function tokenize(input: string): string[] {
  return input.match(/[A-Za-z]+|[0-9]+|\s+|./g) ?? [];
}

function applyWordsignCase(original: string, braille: string): string {
  if (original.toUpperCase() === original) {
    return `⠠⠠${braille}`;
  }

  if (original[0] && original[0] === original[0].toUpperCase()) {
    return `⠠${braille}`;
  }

  return braille;
}

function convertWordToGrade2(word: string, notes: string[]): string {
  const lowerWord = word.toLowerCase();
  const wholeWord = WHOLE_WORD_CONTRACTIONS[lowerWord];
  if (wholeWord) {
    notes.push(`Used whole-word contraction for "${word}".`);
    return applyWordsignCase(word, wholeWord);
  }

  let index = 0;
  let result = "";
  let usedGroupsign = false;

  while (index < lowerWord.length) {
    let matched = false;

    for (const [pattern, braille] of GROUPSIGNS) {
      if (lowerWord.startsWith(pattern, index)) {
        result += braille;
        index += pattern.length;
        matched = true;
        usedGroupsign = true;
        break;
      }
    }

    if (!matched) {
      const char = lowerWord[index];
      result += BRAILLE_LETTERS[char] ?? char;
      index += 1;
    }
  }

  if (usedGroupsign && result !== toGrade1Braille(lowerWord)) {
    notes.push(`Applied Grade 2 groupsigns in "${word}".`);
  }

  return applyWordsignCase(word, result);
}

export function toGrade2Braille(input: string): BrailleConversion {
  const tokens = tokenize(input);
  const notes: string[] = [];

  const grade2Braille = tokens
    .map((token) => {
      if (/^\s+$/.test(token)) {
        return token;
      }

      if (/^[0-9]+$/.test(token)) {
        return toGrade1Braille(token);
      }

      if (WORD_BOUNDARY.test(token)) {
        return convertWordToGrade2(token, notes);
      }

      return toGrade1Braille(token);
    })
    .join("");

  return {
    grade1Braille: toGrade1Braille(input),
    grade2Braille,
    notes: Array.from(new Set(notes)),
    translationStandard: "Prototype Grade 2",
    translatorVersion: "local-handcrafted",
    translationMode: "prototype",
  };
}
