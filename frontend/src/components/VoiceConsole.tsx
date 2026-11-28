import { useEffect, useState } from 'react';
import { Send, Volume2, VolumeX } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';
import { formatINR } from '../lib/format';
import { MicButton } from './MicButton';
import { TranscriptBox } from './TranscriptBox';
import { ConfirmationCard } from './ConfirmationCard';
import { AnswerCard } from './AnswerCard';
import { ExamplePhrases } from './ExamplePhrases';
import { VoiceBanner } from './VoiceBanner';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function VoiceConsole() {
  const { t } = useT();
  const {
    status,
    card,
    candidates,
    answer,
    error,
    notice,
    voiceReplies,
    toggleVoiceReplies,
    submitText,
    selectCandidate,
    retryCommit,
    micTap,
    cancel,
  } = useVoice();
  const [draft, setDraft] = useState('');

  const send = () => {
    const value = draft.trim();
    if (!value) return;
    submitText(value);
    setDraft('');
  };

  // Global keyboard shortcuts: Space toggles the mic, Escape cancels the flow.
  // Enter inside the text field is handled by the input itself.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancel();
        return;
      }
      if (e.code === 'Space' && !isTypingTarget(e.target)) {
        e.preventDefault();
        micTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cancel, micTap]);

  return (
    <div className="flex flex-col items-center gap-4">
      <h1 className="text-xl md:text-2xl font-semibold text-ink text-center leading-snug">
        {t('home.greeting')}
      </h1>

      <VoiceBanner />

      <TranscriptBox />

      <div className="relative">
        <MicButton size="lg" />
        <span className="hidden md:block absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] text-muted">
          <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5">
            {t('home.spaceHint')}
          </kbd>
        </span>
      </div>

      <div className="w-full flex items-center gap-2 mt-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') send();
          }}
          placeholder={t('home.orTypeHere')}
          maxLength={320}
          className="flex-1 min-h-[48px] rounded-xl border border-slate-300 px-4 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
        <button
          type="button"
          onClick={send}
          aria-label={t('home.send')}
          className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl bg-primary text-white hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Send size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={toggleVoiceReplies}
          aria-label={t('voice.speakerAria')}
          aria-pressed={voiceReplies}
          className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white text-muted hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {voiceReplies ? (
            <Volume2 size={18} aria-hidden="true" />
          ) : (
            <VolumeX size={18} aria-hidden="true" />
          )}
        </button>
      </div>

      {notice && (
        <p className="text-xs text-amber-600">{t(notice)}</p>
      )}

      {candidates.length > 0 && status === 'asking' && (
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-medium text-ink mb-2">{t('ask.whichOne')}</p>
          <div className="flex flex-wrap gap-2">
            {candidates.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => selectCandidate(c)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-surface px-3 py-2 text-sm text-ink hover:border-primary hover:bg-primary-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="font-medium">{c.name}</span>
                <span className="ml-2 text-xs text-muted">
                  {formatINR(c.balance)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {card && <ConfirmationCard />}
      {answer && <AnswerCard />}

      {answer?.key === 'unknown.title' && (
        <p className="text-sm text-muted text-center">{t('unknown.body')}</p>
      )}

      {error && (
        <div className="w-full rounded-2xl border border-owed/30 bg-red-50 p-4 text-sm text-owed">
          <p className="mb-2">{t(error)}</p>
          {card && (
            <button
              type="button"
              onClick={retryCommit}
              className="min-h-[40px] rounded-lg bg-owed px-3 py-1.5 font-semibold text-white hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-owed"
            >
              {t('error.retry')}
            </button>
          )}
        </div>
      )}

      <ExamplePhrases />
    </div>
  );
}