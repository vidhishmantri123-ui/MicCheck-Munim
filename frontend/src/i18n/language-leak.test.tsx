import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { App } from '../App';
import { I18nProvider } from '../i18n/I18nProvider';
import { DataProvider } from '../data/DataProvider';
import { VoiceProvider } from '../voice/VoiceProvider';
import { SettingsDialog } from '../components/SettingsDialog';

function res(payload: unknown) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) } as unknown as Response;
}

const NAMES = [
  'Sharma', 'Ramesh', 'Verma', 'Priya', 'Suresh', 'Meena', 'Raju', 'Anil',
  'Kavya', 'Ben', 'Tai', 'Bhai', 'Kaka', 'Patil', 'Atta', 'Chawal', 'Dal',
  'Chini', 'Tel', 'Namak', 'Doodh', 'Maida', 'Sugar', 'Rice',
];
const ALLOWED = new Set([
  'Munim', 'GitHub', 'Chrome', 'Edge', 'EN', 'HI', 'MR',
  'kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'box', 'units',
  ...NAMES,
]);

function latinWords(text: string): string[] {
  return text.match(/[A-Za-z]{2,}/g) ?? [];
}

// The language toggle shows each language in its own script (हिं / मरा); these
// proper-noun labels are expected even in the English UI.
function stripLangToggle(text: string): string {
  return text.replace(/हिं/g, '').replace(/मरा/g, '');
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/customers'))
        return res({
          customers: [
            { id: 1, name: 'Sharma', balance: 700, last_activity_at: new Date().toISOString() },
            { id: 2, name: 'Ramesh Verma', balance: 0, last_activity_at: null },
          ],
          total_outstanding: 700,
          counts: { customers: 2, owing: 1 },
        });
      if (url.includes('/api/stock'))
        return res({
          items: [
            { id: 1, name: 'Atta', names: { en: 'Atta', hi: 'आटा', mr: 'कणिक' }, quantity: 2, unit: 'kg', low_threshold: 5, is_low: true },
          ],
        });
      if (url.includes('/api/summary/today'))
        return res({ date: '2026-01-10', credit_given: 200, collected: 500, expenses: 1200, net: -700, transactions_count: 3, total_outstanding: 700 });
      if (url.includes('/api/activity'))
        return res({ items: [{ id: 1, kind: 'udhaar', params: { customer: 'Sharma' }, amount: 200, created_at: new Date().toISOString() }] });
      return res({});
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function renderApp(lang: 'en' | 'hi' | 'mr') {
  localStorage.setItem('munim.lang', lang);
  localStorage.setItem('munim.coachSeen', '1'); // avoid coach noise
  const view = render(<App />);
  // Let the data fetches resolve.
  await waitFor(() => expect(screen.getAllByText(/./).length).toBeGreaterThan(0));
  await new Promise((r) => setTimeout(r, 50));
  return view;
}

describe('language leak', () => {
  it('English UI has no Devanagari anywhere', async () => {
    await renderApp('en');
    const text = stripLangToggle(document.body.textContent ?? '');
    expect(text).not.toMatch(/[\u0900-\u097F]/);
  });

  for (const lang of ['hi', 'mr'] as const) {
    it(`${lang} UI has no stray Latin words outside the allowlist`, async () => {
      await renderApp(lang);
      const text = document.body.textContent ?? '';
      const offenders = latinWords(text).filter((w) => !ALLOWED.has(w));
      expect(offenders, `Latin leaks in ${lang}: ${[...new Set(offenders)].join(', ')}`).toEqual([]);
    });
  }

  it('Settings sheet localizes in all three languages', async () => {
    for (const lang of ['en', 'hi', 'mr'] as const) {
      localStorage.setItem('munim.lang', lang);
      const view = render(
        <I18nProvider>
          <DataProvider>
            <VoiceProvider>
              <SettingsDialog open onClose={() => {}} />
            </VoiceProvider>
          </DataProvider>
        </I18nProvider>,
      );
      const text = document.body.textContent ?? '';
      if (lang === 'en') expect(stripLangToggle(text)).not.toMatch(/[\u0900-\u097F]/);
      else {
        const offenders = latinWords(text).filter((w) => !ALLOWED.has(w));
        expect(offenders, `Latin leaks in ${lang} settings: ${[...new Set(offenders)].join(', ')}`).toEqual([]);
      }
      view.unmount();
      localStorage.clear();
      document.body.innerHTML = '';
    }
  });
});