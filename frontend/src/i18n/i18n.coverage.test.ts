import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import en from './en.json';
import hi from './hi.json';
import mr from './mr.json';

const DICTS: Record<string, Record<string, string>> = { en, hi, mr };

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.py')) out.push(full);
  }
  return out;
}

function backendKeys(): string[] {
  const backendApp = path.resolve(process.cwd(), '..', 'backend', 'app');
  const keys = new Set<string>();
  const re = /\b(confirm|commit|query)\.[a-z0-9_.]+/g;
  for (const file of walk(backendApp)) {
    const src = fs.readFileSync(file, 'utf8');
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) {
      // Ignore Python method calls like query.strip().
      if (m[0].endsWith('.strip')) continue;
      keys.add(m[0]);
    }
  }
  return [...keys].sort();
}

function placeholders(template: string): string[] {
  const out: string[] = [];
  const re = /\{(\w+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(template)) !== null) out.push(m[1]);
  return out.sort();
}

describe('i18n coverage', () => {
  const keys = backendKeys();

  it('finds backend keys to check', () => {
    expect(keys.length).toBeGreaterThan(10);
  });

  for (const key of keys) {
    it(`has "${key}" in all languages`, () => {
      for (const lang of Object.keys(DICTS)) {
        expect(DICTS[lang][key], `missing ${key} in ${lang}`).toBeTruthy();
      }
    });

    it(`placeholders for "${key}" match across languages`, () => {
      const base = placeholders(en[key]);
      for (const lang of ['hi', 'mr']) {
        expect(placeholders(DICTS[lang][key])).toEqual(base);
      }
    });
  }
});