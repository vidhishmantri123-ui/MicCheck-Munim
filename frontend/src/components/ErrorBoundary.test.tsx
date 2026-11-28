import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from './ErrorBoundary';
import { I18nProvider } from '../i18n/I18nProvider';

function Boom(): JSX.Element {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  it('renders a localized fallback with a reload button when a child throws', () => {
    // Silence the expected React error log for this intentional crash.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <I18nProvider>
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>
      </I18nProvider>,
    );
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /reload app/i }),
    ).toBeInTheDocument();
    spy.mockRestore();
  });

  it('renders children normally when nothing throws', () => {
    render(
      <I18nProvider>
        <ErrorBoundary>
          <div>all good</div>
        </ErrorBoundary>
      </I18nProvider>,
    );
    expect(screen.getByText('all good')).toBeInTheDocument();
  });
});