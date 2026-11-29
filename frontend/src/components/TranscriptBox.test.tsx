import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { I18nProvider } from '../i18n/I18nProvider';
import { DataProvider } from '../data/DataProvider';
import { VoiceProvider, useVoice } from '../voice/VoiceProvider';
import { TranscriptBox } from '../components/TranscriptBox';

function Harness() {
  const { submitText } = useVoice();
  return (
    <div>
      <button type="button" onClick={() => submitText('Sharma ji ko 200 udhaar')}>
        say
      </button>
      <TranscriptBox />
    </div>
  );
}

function res(payload: unknown, ok = true, status = 200) {
  return { ok, status, text: async () => JSON.stringify(payload) } as unknown as Response;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      res({
        intent: 'unknown',
        confidence: 0,
        normalized_text: 'sharma ji ko 200 udhaar',
        params: {},
        missing: [],
        candidates: [],
        needs_confirmation: false,
        confirm: null,
        actions: [],
      }),
    ),
  );
});

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('TranscriptBox persistence', () => {
  it('keeps the bubble visible at least 5s after an unknown result', async () => {
    render(
      <I18nProvider>
        <DataProvider>
          <VoiceProvider>
            <Harness />
          </VoiceProvider>
        </DataProvider>
      </I18nProvider>,
    );
    await act(async () => {
      screen.getByText('say').click();
      await Promise.resolve();
    });
    expect(screen.getByText('Sharma ji ko 200 udhaar')).toBeInTheDocument();

    // Advance 6 seconds: the bubble must still be present.
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByText('Sharma ji ko 200 udhaar')).toBeInTheDocument();
    // A "Heard" history entry is recorded.
    expect(screen.getByText(/Heard \(1\)/)).toBeInTheDocument();
  });
});