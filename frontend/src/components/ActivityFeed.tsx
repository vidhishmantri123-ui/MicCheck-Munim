import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  PackageMinus,
  PackagePlus,
  Receipt,
} from 'lucide-react';
import { getActivity, type ActivityItem } from '../lib/api';
import { useT, type TranslateFn } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';
import { activityText } from '../lib/activityText';

function relativeTime(iso: string, t: TranslateFn): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffSec = Math.round((Date.now() - then) / 1000);
  if (diffSec < 60) return t('activity.time.justNow');
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return t('activity.time.minutes', { n: mins });
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return t('activity.time.hours', { n: hrs });
  return t('activity.time.days', { n: Math.round(hrs / 24) });
}

const ICONS: Record<string, { Icon: typeof Receipt; cls: string }> = {
  udhaar: { Icon: ArrowUpRight, cls: 'text-owed' },
  repayment: { Icon: ArrowDownLeft, cls: 'text-primary' },
  expense: { Icon: Receipt, cls: 'text-slate-500' },
  stock_in: { Icon: PackagePlus, cls: 'text-blue-500' },
  stock_out: { Icon: PackageMinus, cls: 'text-blue-500' },
};

export function ActivityFeed() {
  const { t } = useT();
  const { activity } = useVoice();
  const [remote, setRemote] = useState<ActivityItem[]>([]);

  useEffect(() => {
    let active = true;
    getActivity(50)
      .then((res) => {
        if (active) setRemote(res.items);
      })
      .catch(() => {
        /* offline – keep local */
      });
    return () => {
      active = false;
    };
  }, [activity.length]);

  // Merge local (voice, not yet persisted) items with remote, newest first.
  // Coerce to arrays defensively: a non-iterable value here must never crash the
  // whole app (the ErrorBoundary would otherwise replace the screen).
  const localItems: ActivityItem[] = Array.isArray(activity) ? activity : [];
  const remoteItems: ActivityItem[] = Array.isArray(remote) ? remote : [];
  const seen = new Set<string>();
  const merged: ActivityItem[] = [];
  for (const item of localItems) {
    const key = `${item.kind}-${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  for (const item of remoteItems) {
    const key = `${item.kind}-${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h2 className="sticky top-0 z-10 bg-surface px-1 pb-2 text-lg font-semibold text-ink">
        {t('activity.title')}
      </h2>
      {merged.length === 0 ? (
        <p className="text-sm text-muted leading-relaxed">
          {t('activity.empty')}
        </p>
      ) : (
        <ul className="scroll-subtle max-h-[min(60dvh,28rem)] divide-y divide-slate-100 overflow-y-auto overscroll-contain pr-1 md:max-h-[calc(100dvh-14rem)]">
          {merged.map((item) => {
            const meta = ICONS[item.kind] ?? ICONS.expense;
            const { Icon, cls } = meta;
            const text = activityText(item, t);
            return (
              <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 py-2.5">
                <span className={`shrink-0 ${cls}`}>
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0 truncate text-sm text-ink">
                  {text}
                </span>
                <span className="shrink-0 text-xs text-muted">
                  {relativeTime(item.created_at, t)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}