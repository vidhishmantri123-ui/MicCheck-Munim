import { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  PackageMinus,
  PackagePlus,
  Receipt,
  Volume2,
  Square,
} from 'lucide-react';
import { useT, SPEECH_LANG_MAP } from '../i18n/I18nProvider';
import { useActivity, useSummaryToday } from '../data/DataProvider';
import { useSpeechSynthesis } from '../voice/useSpeechSynthesis';
import { useVoice } from '../voice/VoiceProvider';
import { buildSpoken } from '../voice/speechText';
import { formatINR } from '../lib/format';
import { activityText } from '../lib/activityText';
import { isTodayIST, istTimeLabel } from '../lib/time';
import { StatCard } from '../components/StatCard';
import { Skeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { MicHint } from '../components/MicHint';

const ICONS: Record<string, { Icon: typeof Receipt; cls: string }> = {
  udhaar: { Icon: ArrowUpRight, cls: 'text-owed' },
  repayment: { Icon: ArrowDownLeft, cls: 'text-primary' },
  expense: { Icon: Receipt, cls: 'text-slate-500' },
  stock_in: { Icon: PackagePlus, cls: 'text-blue-500' },
  stock_out: { Icon: PackageMinus, cls: 'text-blue-500' },
};

const AMOUNT_CLS: Record<string, string> = {
  udhaar: 'text-owed',
  repayment: 'text-primary',
  expense: 'text-slate-600',
  stock_in: 'text-blue-600',
  stock_out: 'text-blue-600',
};

export function Today() {
  const { t, lang } = useT();
  const summary = useSummaryToday();
  const activity = useActivity(50);
  const { speak, cancel, speaking } = useSpeechSynthesis();
  const { voiceReplies, toggleVoiceReplies } = useVoice();

  const s = summary.data;
  const todayItems = useMemo(
    () => (activity.data?.items ?? []).filter((i) => isTodayIST(i.created_at)),
    [activity.data],
  );

  const readSummary = () => {
    if (!s) return;
    const sentence = buildSpoken(
      t,
      'today.summarySentence',
      {
        credit: s.credit_given,
        collected: s.collected,
        expenses: s.expenses,
        net: s.net,
      },
      lang,
    );
    void speak(sentence, { lang: SPEECH_LANG_MAP[lang] });
  };

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center gap-2">
        <CalendarDays size={22} className="text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-ink">{t('nav.today')}</h1>
      </div>

      {summary.loading && !s ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : summary.error ? (
        <ErrorState onRetry={summary.refetch} />
      ) : s ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={t('today.creditGiven')} value={formatINR(s.credit_given)} tone="owed" />
            <StatCard label={t('today.collected')} value={formatINR(s.collected)} tone="ok" />
            <StatCard label={t('today.expenses')} value={formatINR(s.expenses)} />
            <StatCard
              label={t('today.net')}
              value={formatINR(s.net)}
              tone={s.net >= 0 ? 'ok' : 'owed'}
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-surface px-4 py-3">
            <span className="text-sm text-muted">{t('today.totalOutstanding')}</span>
            <span className="text-lg font-bold text-owed">
              {formatINR(s.total_outstanding)}
            </span>
          </div>

          {voiceReplies ? (
            <button
              type="button"
              onClick={speaking ? cancel : readSummary}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {speaking ? (
                <>
                  <Square size={16} aria-hidden="true" /> {t('today.stop')}
                </>
              ) : (
                <>
                  <Volume2 size={18} aria-hidden="true" /> {t('today.readSummary')}
                </>
              )}
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-surface px-4 py-3">
              <span className="text-sm text-muted">{t('today.voiceOff')}</span>
              <button
                type="button"
                onClick={toggleVoiceReplies}
                className="min-h-[40px] rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {t('today.voiceOn')}
              </button>
            </div>
          )}
        </>
      ) : null}

      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-ink">{t('today.activity')}</h2>
        {activity.loading && todayItems.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 rounded-2xl" />
            ))}
          </div>
        ) : todayItems.length === 0 ? (
          <div className="space-y-3">
            <EmptyState
              icon={<CalendarDays size={32} />}
              title={t('today.emptyTitle')}
              text={t('today.emptyText')}
            />
            <MicHint text={t('today.micHint')} />
          </div>
        ) : (
          <ul className="scroll-subtle max-h-[min(60dvh,28rem)] divide-y divide-slate-100 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white px-4 md:max-h-[calc(100dvh-22rem)]">
            {todayItems.map((item) => {
              const meta = ICONS[item.kind] ?? ICONS.expense;
              const { Icon, cls } = meta;
              return (
                <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 py-3">
                  <span className={`shrink-0 ${cls}`}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0 truncate text-sm text-ink">
                    {activityText(item, t)}
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {istTimeLabel(item.created_at)}
                  </span>
                  {typeof item.amount === 'number' && (
                    <span className={`shrink-0 text-sm font-semibold ${AMOUNT_CLS[item.kind] ?? 'text-ink'}`}>
                      {formatINR(item.amount)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}