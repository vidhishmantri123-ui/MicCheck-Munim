import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Github,
  Info,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useT, SPEECH_LANG_MAP } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';
import { useData } from '../data/DataProvider';
import { seed, reset, errorKey, getAiStatus, type AiStatus } from '../lib/api';
import {
  clampRate,
  getSpeechRate,
  setSpeechRate,
  pickVoice,
} from '../voice/useSpeechSynthesis';
import { LanguageToggle } from './LanguageToggle';

const APP_VERSION = '0.5.0';
const GITHUB_URL = 'https://github.com/vidhishmantri123-ui/munim';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
}

function useFocusTrap(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () =>
      node
        ? Array.from(
            node.querySelectorAll<HTMLElement>(
              'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => !el.hasAttribute('disabled'))
        : [];
    // Focus the first control (or the container).
    const first = focusables()[0];
    (first ?? node)?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstItem) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);
  return ref;
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const { t, lang } = useT();
  const { voiceReplies, toggleVoiceReplies, supported } = useVoice();
  const { refresh } = useData();

  const [rate, setRate] = useState(getSpeechRate);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const trapRef = useFocusTrap(open, onClose);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      setNotice(null);
      return;
    }
    setRate(getSpeechRate());
    getAiStatus()
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const load = () => setVoices(window.speechSynthesis.getVoices());
      load();
      window.speechSynthesis.addEventListener('voiceschanged', load);
      return () =>
        window.speechSynthesis.removeEventListener('voiceschanged', load);
    }
  }, [open]);

  const flash = useCallback((key: string, isError = false) => {
    setNotice(key);
    setNoticeIsError(isError);
  }, []);

  const onRateChange = (value: number) => {
    const clamped = clampRate(value);
    setRate(clamped);
    setSpeechRate(clamped);
  };

  const loadDemo = async (profile = 'default') => {
    setBusy(true);
    try {
      await seed(true, profile);
      refresh();
      flash('settings.demoLoaded');
    } catch (err) {
      flash(errorKey(err), true);
    } finally {
      setBusy(false);
    }
  };

  const doReset = async () => {
    setBusy(true);
    try {
      await reset();
      refresh();
      setConfirmReset(false);
      flash('settings.resetDone');
    } catch (err) {
      flash(errorKey(err), true);
    } finally {
      setBusy(false);
    }
  };

  const playTest = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(t('confirm.udhaar', {
      name: t('app.name'),
      amount: '200',
    }));
    utter.lang = SPEECH_LANG_MAP[lang];
    utter.rate = getSpeechRate();
    const { voice } = pickVoice(window.speechSynthesis.getVoices(), utter.lang);
    if (voice) utter.voice = voice;
    window.speechSynthesis.speak(utter);
  };

  const recognitionOk = supported;
  const ttsByLang = useMemo(() => {
    const result: Record<string, boolean> = {};
    for (const code of ['en-IN', 'hi-IN', 'mr-IN'] as const) {
      result[code] = voices.some(
        (v) => v.lang.toLowerCase() === code.toLowerCase(),
      );
    }
    return result;
  }, [voices]);
  const mrPick = useMemo(
    () => pickVoice(voices, 'mr-IN'),
    [voices],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-end md:items-center md:justify-center bg-ink/40 md:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={trapRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('settings.title')}
        tabIndex={-1}
        className="w-full max-w-sm md:max-w-md h-full md:h-auto max-h-full md:max-h-[90vh] overflow-y-auto bg-white shadow-xl p-5 pb-8 md:rounded-3xl animate-[slideUp_0.2s_ease-out] focus:outline-none"
        style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <SettingsIcon size={20} className="text-primary" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-ink">
              {t('settings.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('settings.close')}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Language */}
        <section className="mb-5">
          <h3 className="text-sm font-medium text-muted mb-2">
            {t('settings.language')}
          </h3>
          <LanguageToggle />
        </section>

        {/* AI assistant */}
        <section className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-muted" aria-hidden="true" />
              <span className="text-sm font-medium text-ink">
                {t('settings.aiTitle')}
              </span>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                aiStatus?.configured && aiStatus?.enabled
                  ? 'bg-primary text-white'
                  : 'bg-slate-300 text-ink'
              }`}
            >
              {aiStatus?.configured && aiStatus?.enabled
                ? t('settings.aiOn')
                : !aiStatus?.configured
                  ? t('settings.aiKeyMissing')
                  : t('settings.aiDisabled')}
            </span>
          </div>
          <p className="mt-2 text-xs text-muted leading-snug">
            {t('settings.aiExplain')}
          </p>
          <p className="mt-1 text-xs text-muted leading-snug">
            {t('settings.aiPrivacy')}
          </p>
        </section>

        {/* Voice replies */}
        <section className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Volume2 size={18} className="text-muted" aria-hidden="true" />
            <span className="text-sm text-ink">{t('settings.voiceReplies')}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={voiceReplies}
            onClick={toggleVoiceReplies}
            className={`relative min-h-[32px] w-14 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              voiceReplies ? 'bg-primary' : 'bg-slate-300'
            }`}
          >
            <span className="sr-only">{t('settings.voiceReplies')}</span>
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${
                voiceReplies ? 'left-7' : 'left-1'
              }`}
            />
          </button>
        </section>

        {/* Speech speed */}
        <section className="mb-5">
          <h3 className="text-sm font-medium text-muted mb-2">
            {t('settings.speed')}
          </h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onRateChange(rate - 0.1)}
              disabled={rate <= 0.7 + 1e-6}
              aria-label={`${t('settings.speed')} −`}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white text-xl font-bold text-ink hover:bg-slate-50 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              −
            </button>
            <span
              role="status"
              aria-live="polite"
              className="flex-1 text-center text-2xl font-bold tabular-nums text-ink"
            >
              {rate.toFixed(1)}×
            </span>
            <button
              type="button"
              onClick={() => onRateChange(rate + 0.1)}
              disabled={rate >= 1.3 - 1e-6}
              aria-label={`${t('settings.speed')} +`}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white text-xl font-bold text-ink hover:bg-slate-50 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={playTest}
            className="mt-2 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-ink font-medium hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Play size={16} aria-hidden="true" />
            {t('settings.playTest')}
          </button>
        </section>

        {/* Voice check */}
        <section className="mb-5 rounded-2xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-ink mb-2">
            {t('settings.voiceCheckTitle')}
          </h3>
          <dl className="text-sm space-y-1.5">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t('settings.recognition')}</dt>
              <dd
                className={
                  recognitionOk ? 'text-primary-dark' : 'text-owed'
                }
              >
                {recognitionOk
                  ? t('settings.available')
                  : t('settings.notAvailable')}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">EN</dt>
              <dd className={ttsByLang['en-IN'] ? 'text-primary-dark' : 'text-owed'}>
                {ttsByLang['en-IN']
                  ? t('settings.available')
                  : t('settings.notAvailable')}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">HI</dt>
              <dd className={ttsByLang['hi-IN'] ? 'text-primary-dark' : 'text-owed'}>
                {ttsByLang['hi-IN']
                  ? t('settings.available')
                  : t('settings.notAvailable')}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t('settings.mrVoice')}</dt>
              <dd className="text-ink text-right text-xs">
                {mrPick.fallback
                  ? t('settings.usingFallback')
                  : mrPick.voice
                    ? t('settings.usingExact', { lang: 'MR' })
                    : t('settings.notAvailable')}
              </dd>
            </div>
          </dl>
          {voices.length === 0 && (
            <p className="mt-2 text-xs text-owed">{t('settings.noTts')}</p>
          )}
          <button
            type="button"
            onClick={playTest}
            className="mt-3 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-ink font-medium hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Play size={16} aria-hidden="true" />
            {t('settings.playTest')}
          </button>
        </section>

        {/* Demo data */}
        <section className="mb-5 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => loadDemo('default')}
              disabled={busy}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-white font-medium hover:bg-primary-dark disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <RotateCcw size={16} aria-hidden="true" />
              {t('common.loadDemo')}
            </button>
            <button
              type="button"
              onClick={() => loadDemo('ai')}
              disabled={busy}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-primary/40 bg-white text-primary font-medium hover:bg-primary-tint disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Sparkles size={16} aria-hidden="true" />
              {t('settings.loadAiDemo')}
            </button>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              disabled={busy}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-owed/40 bg-white text-owed font-medium hover:bg-red-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-owed"
            >
              {t('settings.resetDemo')}
            </button>
          ) : (
            <div className="rounded-2xl border border-owed/40 bg-red-50 p-4">
              <p className="text-sm font-semibold text-owed mb-1">
                {t('settings.resetTitle')}
              </p>
              <p className="text-xs text-owed/90 mb-3">
                {t('settings.resetWarning')}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  disabled={busy}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white text-ink font-medium hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {t('settings.cancel')}
                </button>
                <button
                  type="button"
                  onClick={doReset}
                  disabled={busy}
                  className="flex-1 min-h-[44px] rounded-xl bg-owed text-white font-semibold hover:opacity-90 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-owed"
                >
                  {t('settings.resetConfirm')}
                </button>
              </div>
            </div>
          )}
        </section>

        {notice && (
          <p
            role="status"
            className={`mb-4 text-sm ${noticeIsError ? 'text-owed' : 'text-primary-dark'}`}
          >
            {t(notice)}
          </p>
        )}

        {/* About */}
        <section className="pt-4 border-t border-slate-200">
          <div className="flex items-center gap-2 mb-1">
            <Info size={16} className="text-muted" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink">
              {t('settings.about')}
            </h3>
          </div>
          <p className="text-xs text-muted mb-2">
            {t('settings.version', { version: APP_VERSION })}
          </p>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 text-sm text-primary-dark font-medium hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            <Github size={16} aria-hidden="true" />
            {t('settings.github')}
          </a>
        </section>
      </div>
    </div>
  );
}

export function SettingsButton({ className = '' }: { className?: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('settings.openAria')}
        className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${className}`}
      >
        <SettingsIcon size={20} aria-hidden="true" />
      </button>
      <SettingsDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}