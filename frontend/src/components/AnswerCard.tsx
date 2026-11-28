import { AlertTriangle } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';

const WARNING_KEY: Record<string, string> = {
  overpaid: 'warning.overpaid',
  stock_clamped: 'warning.stock_clamped',
  unit_mismatch: 'warning.unit_mismatch',
};

export function AnswerCard() {
  const { t } = useT();
  const { answer, warning } = useVoice();
  if (!answer) return null;

  return (
    <div
      className="w-full max-w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-[slideUp_0.25s_ease-out]"
      aria-live="polite"
    >
      <p className="text-base text-ink leading-relaxed break-words hyphens-auto">
        {t(answer.key, answer.params)}
      </p>
      {warning && WARNING_KEY[warning] && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {t(WARNING_KEY[warning], {
              shortfall: 0,
              unit: '',
            })}
          </span>
        </p>
      )}
    </div>
  );
}