import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  info: string | null;
}

function ErrorFallback({
  error,
  info,
}: {
  error: Error | null;
  info: string | null;
}) {
  const { t } = useT();
  return (
    <div className="min-h-screen flex items-center justify-center bg-white p-6">
      <div
        role="alert"
        className="w-full max-w-md rounded-3xl border border-owed/30 bg-red-50 p-6 text-center"
      >
        <AlertTriangle
          size={32}
          className="mx-auto mb-3 text-owed"
          aria-hidden="true"
        />
        <h1 className="text-lg font-semibold text-ink mb-1">
          {t('error.boundaryTitle')}
        </h1>
        <p className="text-sm text-muted mb-4">{t('error.boundaryBody')}</p>

        {error && (
          <details className="mb-4 text-left">
            <summary className="cursor-pointer text-xs text-muted select-none">
              {t('error.details')}
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white/80 p-2 font-mono text-[11px] leading-snug text-ink">
              {error.message}
              {info ? `\n\n${info}` : ''}
            </pre>
          </details>
        )}

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <RotateCcw size={18} aria-hidden="true" />
          {t('error.reload')}
        </button>
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, error: null, info: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error, info: null };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Surface the error in the console and in the fallback UI for debugging
    // without crashing the app.
    console.error('Unhandled UI error', error, info);
    this.setState({ error, info: info.componentStack ?? null });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return <ErrorFallback error={this.state.error} info={this.state.info} />;
    }
    return this.props.children;
  }
}