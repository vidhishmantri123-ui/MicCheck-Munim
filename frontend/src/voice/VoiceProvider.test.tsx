import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../i18n/I18nProvider';
import { DataProvider } from '../data/DataProvider';
import { VoiceProvider, useVoice } from './VoiceProvider';

function makeResponse(payload: unknown) {
  return {
    ok: true,
    text: async () => JSON.stringify(payload),
  } as unknown as Response;
}

const completeUdhhaar = {
  intent: 'udhaar',
  confidence: 1,
  normalized_text: '',
  params: {
    customer: { id: 1, name: 'Sharma', spoken_name: 'Sharma ji', is_new: false },
    amount: 200,
  },
  missing: [],
  candidates: [],
  needs_confirmation: true,
  confirm: { key: 'confirm.udhaar', params: { name: 'Sharma ji', amount: 200 } },
};

function parseFor(body: { text: string; expect?: string }) {
  if (body.expect === 'amount') return completeUdhhaar;
  const text = body.text.toLowerCase();
  if (text.includes('ambiguous')) {
    return {
      intent: 'udhaar',
      confidence: 0.6,
      normalized_text: '',
      params: { amount: 200 },
      missing: ['customer'],
      candidates: [
        { id: 1, name: 'Sharma', balance: 500 },
        { id: 2, name: 'Sharma Varma', balance: 500 },
      ],
      needs_confirmation: true,
      confirm: { key: 'confirm.udhaar', params: { name: 'Sharma', amount: 200 } },
    };
  }
  if (text.includes('udhaar')) {
    if (/\d/.test(text)) return completeUdhhaar;
    return {
      intent: 'udhaar',
      confidence: 0.6,
      normalized_text: '',
      params: {
        customer: { id: 1, name: 'Sharma', spoken_name: 'Sharma ji', is_new: false },
      },
      missing: ['amount'],
      candidates: [],
      needs_confirmation: true,
      confirm: null,
    };
  }
  if (text.includes('balance')) {
    return { intent: 'query_balance', confidence: 1, normalized_text: '', params: {}, missing: [], candidates: [], needs_confirmation: false, confirm: null };
  }
  return { intent: 'unknown', confidence: 0, normalized_text: '', params: {}, missing: [], candidates: [], needs_confirmation: false, confirm: null };
}

function commitFor() {
  return {
    ok: true,
    intent: 'udhaar',
    duplicate: false,
    result: { balance: 200 },
    answer: {
      key: 'commit.udhaar.done',
      params: { name: 'Sharma ji', amount: 200, balance: 200 },
    },
    activity_item: {
      id: 1,
      kind: 'udhaar',
      params: { customer: 'Sharma ji' },
      amount: 200,
      created_at: '2026-01-01T00:00:00Z',
    },
  };
}

let commitCalls: Array<Record<string, unknown>> = [];

function Harness() {
  const v = useVoice();
  return (
    <div>
      <button onClick={() => v.submitText('Sharma ji ke 200 udhaar')}>complete</button>
      <button onClick={() => v.submitText('Sharma ji ke udhaar')}>missing</button>
      <button onClick={() => v.submitText('do sau')}>followup</button>
      <button onClick={() => v.submitText('ambiguous udhaar')}>ambiguous</button>
      <button onClick={() => v.submitText('Sharma ka balance')}>query</button>
      <button onClick={() => v.submitText('hello')}>unknown</button>
      <button onClick={v.confirmYes}>yes</button>
      <button onClick={v.confirmNo}>no</button>
      {v.candidates.map((c) => (
        <button key={c.id} onClick={() => v.selectCandidate(c)}>
          pick-{c.name}
        </button>
      ))}
      <div data-testid="status">{v.status}</div>
      <div data-testid="card">{v.card ? v.card.intent : ''}</div>
      <div data-testid="answer">{v.answer ? v.answer.key : ''}</div>
    </div>
  );
}

function setup() {
  return render(
    <I18nProvider>
      <DataProvider>
        <VoiceProvider>
          <Harness />
        </VoiceProvider>
      </DataProvider>
    </I18nProvider>,
  );
}

beforeEach(() => {
  commitCalls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (url.endsWith('/api/parse')) return makeResponse(parseFor(body));
      if (url.endsWith('/api/commit')) {
        commitCalls.push(body);
        return makeResponse(commitFor());
      }
      if (url.endsWith('/api/query')) {
        return makeResponse({
          answer: { key: 'query.balance', params: { name: 'Sharma', balance: 200 } },
          data: {},
        });
      }
      return makeResponse({ items: [] });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('VoiceProvider pipeline', () => {
  it('complete udhaar -> confirm -> yes commits once', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('complete'));
    expect(await screen.findByTestId('card')).toHaveTextContent('udhaar');
    await user.click(screen.getByText('yes'));
    await waitFor(() => expect(screen.getByTestId('answer')).toHaveTextContent('commit.udhaar.done'));
    expect(commitCalls).toHaveLength(1);
    expect(screen.getByTestId('status')).toHaveTextContent('answering');
  });

  it('udhaar missing amount -> follow-up -> yes', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('missing'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('asking'));
    await user.click(screen.getByText('followup'));
    expect(await screen.findByTestId('card')).toHaveTextContent('udhaar');
    await user.click(screen.getByText('yes'));
    await waitFor(() => expect(commitCalls).toHaveLength(1));
    expect(commitCalls[0].params).toMatchObject({ amount: 200 });
  });

  it('ambiguous name -> pick a candidate -> confirm', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('ambiguous'));
    const pick = await screen.findByText('pick-Sharma');
    await user.click(pick);
    expect(await screen.findByTestId('card')).toHaveTextContent('udhaar');
    await user.click(screen.getByText('yes'));
    await waitFor(() => expect(commitCalls).toHaveLength(1));
  });

  it('query is answered without confirmation', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('query'));
    await waitFor(() => expect(screen.getByTestId('answer')).toHaveTextContent('query.balance'));
    expect(screen.getByTestId('card')).toHaveTextContent('');
    expect(commitCalls).toHaveLength(0);
  });

  it('unknown shows the unknown answer', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('unknown'));
    await waitFor(() => expect(screen.getByTestId('answer')).toHaveTextContent('unknown.title'));
  });

  it('no dismisses without saving', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('complete'));
    await screen.findByTestId('card');
    await user.click(screen.getByText('no'));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('idle'));
    expect(commitCalls).toHaveLength(0);
  });

  it('double click on yes results in a single commit', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('complete'));
    await screen.findByTestId('card');
    await user.dblClick(screen.getByText('yes'));
    await waitFor(() => expect(commitCalls).toHaveLength(1));
    expect(commitCalls).toHaveLength(1);
  });
});