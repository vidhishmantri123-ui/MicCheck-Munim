/**
 * Time helpers. All "today"/day-boundary logic uses Asia/Kolkata via
 * Intl.DateTimeFormat with an explicit timeZone, so it is independent of the
 * device timezone.
 */
export const IST_TIMEZONE = 'Asia/Kolkata';

const dayKeyFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYY-MM-DD for the given instant in Asia/Kolkata. */
export function istDayKey(input: Date | string | number): string {
  const date = input instanceof Date ? input : new Date(input);
  return dayKeyFmt.format(date);
}

/** True when the instant falls on the same IST calendar day as `now`. */
export function isTodayIST(input: Date | string | number, now: number = Date.now()): boolean {
  return istDayKey(input) === istDayKey(now);
}

export type RelativeKind = 'today' | 'yesterday' | 'past';

export interface RelativeResult {
  kind: RelativeKind;
  /** Pre-formatted text for the 'past' kind (e.g. "3 days ago"). */
  text?: string;
}

const rtfCache = new Map<string, Intl.RelativeTimeFormat>();

function rtf(lang: string): Intl.RelativeTimeFormat {
  let f = rtfCache.get(lang);
  if (!f) {
    f = new Intl.RelativeTimeFormat(lang, { numeric: 'always' });
    rtfCache.set(lang, f);
  }
  return f;
}

/**
 * Classify an ISO timestamp relative to now in IST. Returns 'today' /
 * 'yesterday' (caller localizes the label) or 'past' with a formatted string
 * like "3 days ago" / "2 hours ago".
 */
export function relativeTime(
  input: Date | string | number,
  lang: string,
  now: number = Date.now(),
): RelativeResult {
  const date = input instanceof Date ? input : new Date(input);
  const todayKey = istDayKey(now);
  const key = istDayKey(date);
  if (key === todayKey) return { kind: 'today' };

  const dayMs = 86_400_000;
  const yesterdayKey = istDayKey(now - dayMs);
  if (key === yesterdayKey) return { kind: 'yesterday' };

  const diffMs = date.getTime() - now;
  const absSec = Math.abs(diffMs) / 1000;
  const fmt = rtf(lang);
  if (absSec < 3600) {
    return { kind: 'past', text: fmt.format(Math.round(diffMs / 60000), 'minute') };
  }
  if (absSec < 86400) {
    return { kind: 'past', text: fmt.format(Math.round(diffMs / 3600000), 'hour') };
  }
  return { kind: 'past', text: fmt.format(Math.round(diffMs / dayMs), 'day') };
}

/** hh:mm in IST for activity rows. */
export function istTimeLabel(input: Date | string | number): string {
  const date = input instanceof Date ? input : new Date(input);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}