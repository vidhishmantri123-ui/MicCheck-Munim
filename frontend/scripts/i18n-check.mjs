#!/usr/bin/env node
/**
 * i18n completeness check.
 * Verifies en/hi/mr have identical key sets, matching placeholders, no empty
 * values, Devanagari present in hi/mr, and no duplicate keys.
 * Exits non-zero on any problem.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(__dirname, '..', 'src', 'i18n');
const LANGS = ['en', 'hi', 'mr'];
const ALLOWED_LATIN = ['Munim', '₹', 'kg', 'g', 'l', 'ml', 'pcs', 'EN', 'HI', 'MR'];

function loadRaw(lang) {
  return fs.readFileSync(path.join(dir, `${lang}.json`), 'utf8');
}

function parseJson(raw, lang, problems) {
  try {
    return JSON.parse(raw);
  } catch (e) {
    problems.push(`${lang}.json is not valid JSON: ${e.message}`);
    return {};
  }
}

function findDuplicateKeys(raw, lang, problems) {
  const seen = new Map();
  const re = /^\s*"([^"]+)"\s*:/gm;
  let m;
  while ((m = re.exec(raw)) !== null) {
    const key = m[1];
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  for (const [key, count] of seen) {
    if (count > 1) problems.push(`${lang}.json has duplicate key "${key}" (${count}×)`);
  }
}

function placeholders(str) {
  const out = new Set();
  const re = /\{(\w+)\}/g;
  let m;
  while ((m = re.exec(str)) !== null) out.add(m[1]);
  return out;
}

function hasDevanagari(str) {
  return /[\u0900-\u097F]/.test(str);
}

const problems = [];
const dicts = {};
for (const lang of LANGS) {
  const raw = loadRaw(lang);
  findDuplicateKeys(raw, lang, problems);
  dicts[lang] = parseJson(raw, lang, problems);
}

// 1. identical key sets
const enKeys = new Set(Object.keys(dicts.en));
for (const lang of ['hi', 'mr']) {
  const keys = new Set(Object.keys(dicts[lang]));
  for (const k of enKeys) if (!keys.has(k)) problems.push(`${lang}.json missing key "${k}"`);
  for (const k of keys) if (!enKeys.has(k)) problems.push(`${lang}.json has extra key "${k}"`);
}

// 2. per-key checks
function stripPlaceholders(str) {
  return String(str).replace(/\{\w+\}/g, '');
}
for (const key of enKeys) {
  const en = dicts.en[key];
  for (const lang of LANGS) {
    const val = dicts[lang][key];
    if (val == null) continue;
    if (String(val).trim() === '') problems.push(`${lang}.json "${key}" is empty`);
  }
  // placeholders match English
  const base = placeholders(String(en));
  for (const lang of ['hi', 'mr']) {
    const other = placeholders(String(dicts[lang][key] ?? ''));
    for (const p of base) if (!other.has(p)) problems.push(`${lang}.json "${key}" missing placeholder {${p}}`);
    for (const p of other) if (!base.has(p)) problems.push(`${lang}.json "${key}" has extra placeholder {${p}}`);
  }
  // Devanagari present in hi/mr (ignoring allowed latin tokens and
  // placeholder-only / punctuation-only templates like "{label} · {amount}").
  for (const lang of ['hi', 'mr']) {
    let val = stripPlaceholders(dicts[lang][key] ?? '');
    for (const tok of ALLOWED_LATIN) val = val.split(tok).join('');
    // Latin transliteration keys (speech.*) are allowed to be Latin-only.
    if (key.startsWith('speech.')) continue;
    // Remove digits, punctuation and symbols; keep letters (Latin + Devanagari).
    const lettersOnly = val.replace(/[^\p{L}]/gu, '');
    // Pure structural templates (no letters left) are exempt.
    if (lettersOnly === '') continue;
    // If only Latin letters remain (no Devanagari), it's a violation.
    if (!hasDevanagari(lettersOnly)) {
      problems.push(`${lang}.json "${key}" has no Devanagari characters`);
    }
  }
}

// 3. Spoken strings must differ between hi and mr (Marathi != Hindi).
const SPOKEN_PREFIXES = ['confirm.', 'commit.', 'query.', 'ask.', 'speech.'];
function isSpokenKey(key) {
  return (
    SPOKEN_PREFIXES.some((p) => key.startsWith(p)) ||
    key === 'today.summarySentence'
  );
}
for (const key of enKeys) {
  if (!isSpokenKey(key)) continue;
  if (key.startsWith('speech.')) continue; // Latin transliteration, same by design
  const hi = String(dicts.hi[key] ?? '');
  const mr = String(dicts.mr[key] ?? '');
  // Skip very short shared words (e.g. "आज" today) that are genuinely identical.
  if (hi.length < 6 || mr.length < 6) continue;
  if (hi && mr && hi === mr) {
    problems.push(
      `hi.json and mr.json are identical for spoken key "${key}" (Marathi must differ from Hindi)`,
    );
  }
}

// 4. hi/mr values must not be identical to the English source (allowlist excepted).
function lettersBeyondAllowlist(str) {
  let s = String(str);
  for (const tok of ALLOWED_LATIN) s = s.split(tok).join('');
  s = stripPlaceholders(s);
  return s.replace(/[^\p{L}]/gu, '');
}
for (const key of enKeys) {
  const en = String(dicts.en[key] ?? '');
  if (lettersBeyondAllowlist(en) === '') continue; // pure symbol/unit/number
  for (const lang of ['hi', 'mr']) {
    if (String(dicts[lang][key] ?? '') === en) {
      problems.push(
        `${lang}.json "${key}" is identical to the English source (untranslated)`,
      );
    }
  }
}

if (problems.length > 0) {
  console.error(`i18n:check FAILED with ${problems.length} problem(s):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`i18n:check OK — ${enKeys.size} keys, all languages consistent.`);