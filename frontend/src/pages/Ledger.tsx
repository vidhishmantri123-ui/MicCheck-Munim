import { useState } from 'react';
import { BookOpen, Users } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useCustomers, type CustomerRow } from '../data/DataProvider';
import { seed, ApiError } from '../lib/api';
import { formatINR } from '../lib/format';
import { relativeTime } from '../lib/time';
import { Card } from '../components/Card';
import { SearchBox } from '../components/SearchBox';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Skeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { MicHint } from '../components/MicHint';

function lastActivityLabel(iso: string | null, lang: string, t: ReturnType<typeof useT>['t']): string {
  if (!iso) return '';
  const rel = relativeTime(iso, lang);
  if (rel.kind === 'today') return t('time.today');
  if (rel.kind === 'yesterday') return t('time.yesterday');
  return rel.text ?? '';
}

function Balance({ value, t }: { value: number; t: ReturnType<typeof useT>['t'] }) {
  if (value > 0) {
    return (
      <div className="text-right">
        <p className="text-base font-bold text-owed">{formatINR(value)}</p>
        <p className="text-xs text-owed/80">{t('ledger.owes')}</p>
      </div>
    );
  }
  if (value < 0) {
    return (
      <div className="text-right">
        <p className="text-base font-bold text-blue-600">
          {t('ledger.advance')} {formatINR(-value)}
        </p>
      </div>
    );
  }
  return (
    <div className="text-right">
      <Badge tone="ok">{t('ledger.clear')}</Badge>
    </div>
  );
}

function Row({ row, t, lang }: { row: CustomerRow; t: ReturnType<typeof useT>['t']; lang: string }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-primary/40">
      <Avatar name={row.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">{row.name}</p>
        <p className="text-xs text-muted">
          {t('ledger.lastActivity')}: {lastActivityLabel(row.last_activity_at, lang, t)}
        </p>
      </div>
      <Balance value={row.balance} t={t} />
    </li>
  );
}

export function Ledger() {
  const { t, lang } = useT();
  const [q, setQ] = useState('');
  const { data, loading, error, refetch } = useCustomers(q);

  const loadDemo = async () => {
    try {
      await seed(false);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409)) {
        /* ignore other errors – refetch will surface state */
      }
    }
    refetch();
  };

  const customers = data?.customers ?? [];
  const totalCustomers = data?.counts?.customers ?? customers.length;
  const owing = data?.counts?.owing ?? customers.filter((c) => c.balance > 0).length;

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center gap-2">
        <BookOpen size={22} className="text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-ink">{t('nav.ledger')}</h1>
      </div>

      <Card className="bg-red-50 border-owed/20">
        <p className="text-xs font-semibold uppercase tracking-wide text-owed/80">
          {t('ledger.totalOutstanding')}
        </p>
        <p className="mt-1 text-3xl font-bold text-owed">
          {formatINR(data?.total_outstanding ?? 0)}
        </p>
        <p className="mt-1 text-sm text-owed/80">
          {totalCustomers} {t('ledger.customers')} · {owing} {t('ledger.owing')}
        </p>
      </Card>

      <SearchBox value={q} onChange={setQ} placeholder={t('common.search')} />

      {loading && customers.length === 0 ? (
        <ul className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-6 w-16" />
              </div>
            </li>
          ))}
        </ul>
      ) : error ? (
        <ErrorState onRetry={refetch} />
      ) : customers.length === 0 ? (
        q ? (
          <div className="space-y-3">
            <EmptyState
              icon={<Users size={32} />}
              title={t('common.noMatch')}
              text={t('ledger.noMatchHint')}
            />
            <MicHint text={t('ledger.micHint')} />
          </div>
        ) : (
          <EmptyState
            icon={<Users size={32} />}
            title={t('ledger.emptyTitle')}
            text={t('ledger.emptyText')}
            action={
              <button
                type="button"
                onClick={loadDemo}
                className="mt-1 min-h-[44px] rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {t('common.loadDemo')}
              </button>
            }
          />
        )
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {customers.map((row) => (
            <Row key={row.id} row={row} t={t} lang={lang} />
          ))}
        </ul>
      )}

      <MicHint text={t('ledger.micHint')} />
    </div>
  );
}