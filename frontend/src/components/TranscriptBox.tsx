import { useState } from 'react';
import { History } from 'lucide-react';
import { useT, type Language } from '../i18n/I18nProvider';
import { useVoice, type HeardEntry } from '../voice/VoiceProvider';

const LANG_NATIVE: Record<Language, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

const OUTCOME_KEY: Record<string, string> = {
  saved: 'heard.outcome.saved',
  cancelled: 'heard.outcome.cancelled',
  not_understood: 'heard.outcome.not_understood',
  error: 'heard.outcome.error',
  pending: 'heard.outcome.pending',
};

function timeLabel(at: number): string {
  return new Date(at).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Detect the dominant script of a transcript. */
function scriptOf(text: string): 'devanagari' | 'latin' | 'other' {
  if (/[\u0900-\u097F]/.test(text)) return 'devanagari';
  if (/[A-Za-z]{2,}/.test(text)) return 'latin';
  return 'other';
}

function HistoryRow({ entry, t }: { entry: HeardEntry; t: ReturnType<typeof useT>['t'] }) {
  return (
    <li className="flex items-start gap-2 py-1.5 text-xs">
      <span className="shrink-0 text-muted tabular-nums">{timeLabel(entry.at)}</span>
      <span className="flex-1 min-w-0 break-words text-ink" lang={entry.lang}>
        {entry.text}
      </span>
      <span className="shrink-0 text-muted">
        {t(OUTCOME_KEY[entry.outcome] ?? 'heard.outcome.pending')}
      </span>
    </li>
  );
}

export function TranscriptBox() {
  const { t, lang, setLang } = useT();
  const { lastHeard, heard, interim, status } = useVoice();
  const [showHistory, setShowHistory] = useState(false);

  const listening = status === 'listening';
  const script = lastHeard ? scriptOf(lastHeard.text) : 'other';
  // Suggest a switch only between English and Devanagari (Hindi/Marathi share a script).
  const suggest: Language | null =
    lastHeard && script === 'devanagari' && lang === 'en'
      ? 'hi'
      : lastHeard && script === 'latin' && (lang === 'hi' || lang === 'mr')
        ? 'en'
        : null;

  return (
    <div className="space-y-2">
      {(lastHeard || interim) && (
        <div
          className="rounded-2xl bg-slate-100 px-4 py-3"
          aria-live="polite"
        >
          {lastHeard && (
            <p
              lang={lastHeard.lang}
              className="text-base text-ink leading-relaxed break-words hyphens-auto"
            >
              {lastHeard.text}
            </p>
          )}
          {listening && interim && (
            <p className="text-base text-muted italic">{interim}</p>
          )}
          {lastHeard && (
            <p className="mt-1 text-[11px] uppercase tracking-wide text-muted">
              {t('heard.label', { lang: LANG_NATIVE[lastHeard.lang] })}
            </p>
          )}
        </div>
      )}

      {suggest && lastHeard && (
        <button
          type="button"
          onClick={() => setLang(suggest)}
          className="min-h-[40px] w-full rounded-xl border border-primary/40 bg-primary-tint px-3 text-sm font-medium text-primary-dark hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {t('heard.switchTo', {
            heard: LANG_NATIVE[lastHeard.lang],
            target: LANG_NATIVE[suggest],
          })}
        </button>
      )}

      {heard.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            aria-expanded={showHistory}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-1 text-xs font-medium text-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <History size={14} aria-hidden="true" />
            {t('heard.history')} ({heard.length})
          </button>
          {showHistory && (
            <ul className="mt-1 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-3">
              {heard.map((entry) => (
                <HistoryRow key={entry.id} entry={entry} t={t} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}