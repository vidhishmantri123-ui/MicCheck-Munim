import { useMemo, useState } from 'react';
import { Package } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useStock, type ItemRow } from '../data/DataProvider';
import { seed, ApiError } from '../lib/api';
import { formatINR, formatQty } from '../lib/format';
import { SearchBox } from '../components/SearchBox';
import { Badge } from '../components/Badge';
import { Skeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { MicHint } from '../components/MicHint';

function itemName(item: ItemRow, lang: string): string {
  return item.names?.[lang as 'en' | 'hi' | 'mr'] ?? item.name;
}

function barWidth(item: ItemRow): number {
  const denom = Math.max(item.low_threshold * 2, 0.0001);
  return Math.min(100, Math.max(4, (item.quantity / denom) * 100));
}

export function Stock() {
  const { t, lang } = useT();
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const { data, loading, error, refetch } = useStock(q);

  const loadDemo = async () => {
    try {
      await seed(false);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409)) {
        /* ignore – refetch surfaces state */
      }
    }
    refetch();
  };

  const all = data?.items ?? [];
  const lowCount = all.filter((i) => i.is_low).length;
  const items = useMemo(
    () => (lowOnly ? all.filter((i) => i.is_low) : all),
    [all, lowOnly],
  );

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center gap-2">
        <Package size={22} className="text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-ink">{t('nav.stock')}</h1>
      </div>

      {all.length > 0 && (
        <p className="text-sm text-muted">
          {t('stock.summary', { n: all.length, m: lowCount })}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <SearchBox value={q} onChange={setQ} placeholder={t('common.search')} />
        </div>
        <button
          type="button"
          onClick={() => setLowOnly((v) => !v)}
          aria-pressed={lowOnly}
          className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            lowOnly
              ? 'border-amber-400 bg-amber-100 text-amber-700'
              : 'border-slate-300 bg-white text-muted hover:bg-slate-50'
          }`}
        >
          {t('stock.lowFilter')}
        </button>
      </div>

      {loading && all.length === 0 ? (
        <ul className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="ml-auto h-5 w-16" />
              </div>
              <Skeleton className="mt-3 h-2 w-full" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <ErrorState onRetry={refetch} />
      ) : all.length === 0 ? (
        q ? (
          <div className="space-y-3">
            <EmptyState icon={<Package size={32} />} title={t('common.noMatch')} />
            <MicHint text={t('stock.micHint')} />
          </div>
        ) : (
          <EmptyState
            icon={<Package size={32} />}
            title={t('stock.emptyTitle')}
            text={t('stock.emptyText')}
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
      ) : items.length === 0 ? (
        <EmptyState icon={<Package size={32} />} title={t('common.noMatch')} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink">{itemName(item, lang)}</span>
                <div className="flex items-center gap-2">
                  {item.is_low && <Badge tone="warn">{t('stock.low')}</Badge>}
                  <span className="text-sm font-semibold text-ink">
                    {formatQty(item.quantity)} {t(`unit.${item.unit}`)}
                  </span>
                </div>
              </div>
              {item.price != null && item.price > 0 && (
                <p className="mt-0.5 text-xs text-muted">
                  {t('stock.price', { price: formatINR(item.price) })}{' '}
                  / {t(`unit.${item.unit}`)}
                </p>
              )}
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${item.is_low ? 'bg-amber-500' : 'bg-primary'}`}
                  style={{ width: `${barWidth(item)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <MicHint text={t('stock.hint')} />
    </div>
  );
}