import { useState } from 'react';
import { Mic, MessageCircle, Check, X } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';

const STORAGE_KEY = 'munim.coachSeen';

function alreadySeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function CoachCard() {
  const { t } = useT();
  const [visible, setVisible] = useState(() => !alreadySeen());
  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  const steps = [
    { icon: Mic, text: t('coach.step1') },
    { icon: MessageCircle, text: t('coach.step2') },
    { icon: Check, text: t('coach.step3') },
  ];

  return (
    <div
      role="region"
      aria-label={t('coach.aria')}
      className="mb-6 rounded-2xl border border-primary/30 bg-primary-tint p-4"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h2 className="text-sm font-semibold text-primary-dark">
          {t('coach.title')}
        </h2>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t('coach.dismiss')}
          className="-mt-1 -mr-1 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-primary-dark/70 hover:bg-white/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <ol className="space-y-2">
        {steps.map(({ icon: Icon, text }, i) => (
          <li key={i} className="flex items-start gap-2.5 text-sm text-ink">
            <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-white text-xs font-bold">
              {i + 1}
            </span>
            <Icon size={16} className="mt-1 shrink-0 text-primary-dark" aria-hidden="true" />
            <span className="leading-snug">{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}