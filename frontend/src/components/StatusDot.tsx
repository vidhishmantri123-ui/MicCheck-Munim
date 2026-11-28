import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useT } from '../i18n/I18nProvider';

interface HealthResponse {
  status: string;
  db: boolean;
  version: string;
}

const POLL_INTERVAL_MS = 10_000;

export function StatusDot() {
  const { t } = useT();
  const [connected, setConnected] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    async function checkHealth() {
      try {
        const data = await apiFetch<HealthResponse>('/health');
        if (active) {
          setConnected(data.status === 'ok' && data.db === true);
        }
      } catch {
        if (active) {
          setConnected(false);
        }
      }
    }

    void checkHealth();
    const timer = window.setInterval(() => {
      void checkHealth();
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div
      className="inline-flex items-center gap-2 text-xs font-medium text-muted"
      aria-live="polite"
    >
      <span
        className={`h-2.5 w-2.5 rounded-full shrink-0 ${
          connected ? 'bg-primary' : 'bg-owed'
        }`}
        aria-hidden="true"
      />
      <span>{connected ? t('status.connected') : t('status.offline')}</span>
    </div>
  );
}
