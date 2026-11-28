/**
 * Yes/No classification for spoken confirmations.
 * Whole-token matching only (so "nahi" never matches inside another word and
 * "sahi" is never read as "nahi"). A negation always wins over an affirmation.
 */
export type YesNo = 'yes' | 'no' | 'unknown';

const YES_TOKENS = new Set<string>([
  'haan', 'han', 'ha', 'haa', 'sahi', 'theek', 'thik', 'bilkul',
  'ok', 'okay', 'yes', 'yeah', 'yep', 'correct', 'right', 'confirm', 'kar do',
  'हाँ', 'हां', 'हा', 'जी हाँ', 'सही', 'ठीक', 'बिल्कुल', 'होय', 'हो', 'बरोबर',
  'ठीक आहे', 'करा',
]);

const NO_TOKENS = new Set<string>([
  'nahi', 'nahin', 'nai', 'na', 'galat', 'nako', 'cancel', 'mat', 'ruko',
  'wrong', 'no', 'नहीं', 'नही', 'ना', 'गलत', 'नको', 'रद्द', 'मत', 'रुको',
  'चूक', 'चुकीचे',
]);

/** Normalize text: NFC, lowercase, strip punctuation, collapse whitespace. */
export function normalizeYesNo(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[?!.,;:"'`()\[\]{}<>|@#%^&*+=~`\\/_\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasToken(normalized: string, tokens: Set<string>): boolean {
  if (!normalized) return false;
  const parts = normalized.split(' ');
  for (const tok of tokens) {
    if (tok.includes(' ')) {
      if (` ${normalized} `.includes(` ${tok} `)) return true;
    } else if (parts.includes(tok)) {
      return true;
    }
  }
  return false;
}

/** Classify a single transcript (already-final) as yes / no / unknown. */
export function classify(text: string): YesNo {
  const normalized = normalizeYesNo(text);
  if (hasToken(normalized, NO_TOKENS)) return 'no';
  if (hasToken(normalized, YES_TOKENS)) return 'yes';
  return 'unknown';
}

/**
 * Classify across up to 3 recognition alternatives, returning the first that
 * resolves to yes/no.
 */
export function classifyAlternatives(alternatives: string[]): YesNo {
  for (const alt of alternatives.slice(0, 3)) {
    const result = classify(alt);
    if (result !== 'unknown') return result;
  }
  return 'unknown';
}