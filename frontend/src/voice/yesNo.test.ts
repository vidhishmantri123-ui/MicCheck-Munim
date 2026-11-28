import { describe, expect, it } from 'vitest';
import { classify, classifyAlternatives } from './yesNo';

const CASES: [string, 'yes' | 'no' | 'unknown'][] = [
  // English yes
  ['yes', 'yes'],
  ['yeah', 'yes'],
  ['yep', 'yes'],
  ['ok', 'yes'],
  ['okay', 'yes'],
  ['correct', 'yes'],
  ['right', 'yes'],
  ['confirm', 'yes'],
  ['kar do', 'yes'],
  // English no
  ['no', 'no'],
  ['wrong', 'no'],
  ['cancel', 'no'],
  ['nope', 'unknown'],
  // Hindi yes (Devanagari)
  ['हाँ', 'yes'],
  ['हां', 'yes'],
  ['हा', 'yes'],
  ['जी हाँ', 'yes'],
  ['सही', 'yes'],
  ['ठीक', 'yes'],
  ['बिल्कुल', 'yes'],
  ['करा', 'yes'],
  // Hindi no (Devanagari)
  ['नहीं', 'no'],
  ['नही', 'no'],
  ['ना', 'no'],
  ['गलत', 'no'],
  ['रद्द', 'no'],
  ['मत', 'no'],
  ['रुको', 'no'],
  ['चूक', 'no'],
  ['चुकीचे', 'no'],
  // Hinglish yes (Latin)
  ['haan', 'yes'],
  ['han', 'yes'],
  ['haa', 'yes'],
  ['sahi', 'yes'],
  ['theek', 'yes'],
  ['thik', 'yes'],
  ['bilkul', 'yes'],
  // Hinglish no (Latin)
  ['nahi', 'no'],
  ['nahin', 'no'],
  ['nai', 'no'],
  ['galat', 'no'],
  ['nako', 'no'],
  ['ruko', 'no'],
  // Marathi yes
  ['होय', 'yes'],
  ['हो', 'yes'],
  ['बरोबर', 'yes'],
  // Marathi no
  ['नको', 'no'],
  ['चुकीचे', 'no'],
  // Negation wins
  ['nahi sahi nahi', 'no'],
  ['haan nahi', 'no'],
  ['sahi hai', 'yes'],
  ['हाँ नहीं', 'no'],
  // Whole-token: "sahi" never read as "nahi"
  ['sahi', 'yes'],
  ['nahi', 'no'],
  // Unrelated / empty
  ['', 'unknown'],
  ['theek hai', 'yes'],
  ['kya baat hai', 'unknown'],
  ['sharma ji', 'unknown'],
  // Punctuation & casing
  ['YES!', 'yes'],
  ['  no.  ', 'no'],
  ['Haan,', 'yes'],
];

describe('yesNo.classify', () => {
  for (const [text, expected] of CASES) {
    it(`${JSON.stringify(text)} -> ${expected}`, () => {
      expect(classify(text)).toBe(expected);
    });
  }

  it('has at least 40 cases', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(40);
  });
});

describe('yesNo.classifyAlternatives', () => {
  it('uses the first alternative that classifies', () => {
    expect(classifyAlternatives(['blah', 'nahi', 'haan'])).toBe('no');
    expect(classifyAlternatives(['blah', 'blah', 'haan'])).toBe('yes');
  });

  it('returns unknown when none classify', () => {
    expect(classifyAlternatives(['one', 'two', 'three'])).toBe('unknown');
  });

  it('considers at most 3 alternatives', () => {
    expect(classifyAlternatives(['x', 'y', 'z', 'haan'])).toBe('unknown');
  });
});