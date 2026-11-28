import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../i18n/I18nProvider';
import { DataProvider } from '../data/DataProvider';
import { VoiceProvider } from '../voice/VoiceProvider';
import { Ledger } from './Ledger';
import { Stock } from './Stock';
import { Today } from './Today';

function res(payload: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    text: async () => JSON.stringify(payload),
  } as unknown as Response;
}

function renderPage(node: React.ReactNode) {
  return render(
    <I18nProvider>
      <DataProvider>
        <VoiceProvider>
          <MemoryRouter>{node}</MemoryRouter>
        </VoiceProvider>
      </DataProvider>
    </I18nProvider>,
  );
}

let mode: 'data' | 'empty' | 'error' = 'data';

beforeEach(() => {
  mode = 'data';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (mode === 'error') return res({ error: { message: 'boom' } }, false, 500);
      if (url.includes('/api/customers')) {
        if (mode === 'empty')
          return res({ customers: [], total_outstanding: 0 });
        return res({
          customers: [
            { id: 1, name: 'Sharma', balance: 700, last_activity_at: '2026-01-10T09:00:00+05:00' },
            { id: 2, name: 'Ramesh', balance: 0, last_activity_at: null },
          ],
          total_outstanding: 700,
        });
      }
      if (url.includes('/api/stock')) {
        if (mode === 'empty') return res({ items: [] });
        return res({
          items: [
            { id: 1, name: 'Atta', names: { en: 'Atta', hi: 'आटा', mr: 'कणिक' }, quantity: 2, unit: 'kg', low_threshold: 5, is_low: true },
          ],
        });
      }
      if (url.includes('/api/summary/today')) {
        return res({ date: '2026-01-10', credit_given: 200, collected: 500, expenses: 1200, net: -700, transactions_count: 3, total_outstanding: 700 });
      }
      if (url.includes('/api/activity')) {
        return res({
          items: [
            { id: 1, kind: 'udhaar', params: { customer: 'Sharma' }, amount: 200, created_at: new Date().toISOString() },
          ],
        });
      }
      return res({});
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('Ledger', () => {
  it('renders rows and total outstanding', async () => {
    renderPage(<Ledger />);
    expect(await screen.findByText('Sharma')).toBeInTheDocument();
    expect(screen.getByText('Ramesh')).toBeInTheDocument();
    expect(screen.getAllByText('₹700').length).toBeGreaterThan(0);
  });

  it('shows empty state with a load-demo action', async () => {
    mode = 'empty';
    renderPage(<Ledger />);
    expect(await screen.findByText('No customers yet')).toBeInTheDocument();
    expect(screen.getByText('Load demo shop')).toBeInTheDocument();
  });

  it('shows an error state with retry', async () => {
    mode = 'error';
    renderPage(<Ledger />);
    expect(await screen.findByText('Retry')).toBeInTheDocument();
  });
});

describe('Stock', () => {
  it('renders item name, quantity and low badge', async () => {
    renderPage(<Stock />);
    expect(await screen.findByText('Atta')).toBeInTheDocument();
    expect(screen.getByText('2 kg')).toBeInTheDocument();
    expect(screen.getByText('Low')).toBeInTheDocument();
  });

  it('shows empty state', async () => {
    mode = 'empty';
    renderPage(<Stock />);
    expect(await screen.findByText('No stock items yet')).toBeInTheDocument();
  });
});

describe('Today', () => {
  it('renders stat cards and activity', async () => {
    renderPage(<Today />);
    expect(await screen.findByText('Credit given')).toBeInTheDocument();
    expect(screen.getByText('Collected')).toBeInTheDocument();
    expect(screen.getByText('Read my summary')).toBeInTheDocument();
  });
});