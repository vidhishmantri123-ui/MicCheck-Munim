import { useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';
import { formatINR } from '../lib/format';

const TINT: Record<string, string> = {
  udhaar: 'border-owed/40 bg-red-50',
  repayment: 'border-primary/40 bg-primary-tint',
  expense: 'border-slate-300 bg-slate-50',
  stock_in: 'border-blue-300 bg-blue-50',
  stock_out: 'border-blue-300 bg-blue-50',
};

const CHIP: Record<string, string> = {
  udhaar: 'bg-owed text-white',
  repayment: 'bg-primary text-white',
  expense: 'bg-slate-500 text-white',
  stock_in: 'bg-blue-500 text-white',
  stock_out: 'bg-blue-500 text-white',
};

export function ConfirmationCard() {
  const { t } = useT();
  const { card, status, confirmYes, confirmNo } = useVoice();
  const [price, setPrice] = useState('');
  if (!card) return null;

  const { intent, confirm, source, unclear } = card;
  const p = confirm.params;
  const busy = status === 'committing';
  const isStock = intent === 'stock_in' || intent === 'stock_out';

  const title =
    typeof p.name === 'string'
      ? p.name
      : typeof p.item === 'string'
        ? p.item
        : typeof p.label === 'string'
          ? p.label
          : '';

  const handleYes = () => {
    if (intent === 'stock_in' && price.trim() !== '') {
      const value = Number(price);
      confirmYes(Number.isFinite(value) && value > 0 ? value : undefined);
    } else {
      confirmYes();
    }
  };

  return (
    <div
      className={`w-full max-w-full min-w-0 rounded-2xl border-2 p-5 shadow-sm animate-[slideUp_0.25s_ease-out] ${TINT[intent] ?? 'border-slate-300 bg-white'}`}
      role="dialog"
      aria-label={t('confirm.title')}
    >
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${CHIP[intent] ?? 'bg-slate-500 text-white'}`}
        >
          {t(`activity.kind.${intent}`)}
        </span>
        <span className="text-xs text-muted">{t('confirm.today')}</span>
        {source === 'ai' && (
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
            {t('confirm.aiBadge')}
          </span>
        )}
      </div>

      {!!unclear && unclear.length > 0 && (
        <p className="mb-3 text-xs text-amber-700 bg-amber-50 rounded-lg px-2 py-1">
          {t('confirm.unclear', { n: unclear.length })}
        </p>
      )}

      {title && (
        <p className="text-lg font-semibold text-ink leading-snug break-words hyphens-auto">
          {title}
        </p>
      )}

      <div className="mt-1 mb-4 min-w-0">
        {isStock ? (
          <p className="font-bold text-ink break-words tabular-nums text-[clamp(1.6rem,7vw,2.25rem)]">
            {p.quantity} {t(`unit.${p.unit ?? 'unit'}`)}
          </p>
        ) : (
          <p className="font-bold text-ink break-words tabular-nums text-[clamp(1.6rem,7vw,2.25rem)]">
            {formatINR(Number(p.amount ?? 0))}
          </p>
        )}
      </div>

      {intent === 'stock_in' && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-muted mb-1">
            {t('confirm.priceLabel')}
          </label>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="₹"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
          <p className="mt-1 text-xs text-muted">{t('confirm.priceHelp')}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:flex sm:max-w-md">
        <button
          type="button"
          onClick={confirmNo}
          disabled={busy}
          className="flex min-h-[48px] w-full sm:flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-3 text-ink font-semibold hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X size={18} className="shrink-0" aria-hidden="true" />
          {t('confirm.no')}
        </button>
        <button
          type="button"
          onClick={handleYes}
          disabled={busy}
          aria-busy={busy}
          className="flex min-h-[48px] w-full sm:flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-3 text-white font-semibold hover:bg-primary-dark disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {busy ? (
            <Loader2 size={18} className="shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Check size={18} className="shrink-0" aria-hidden="true" />
          )}
          {t('confirm.yes')}
        </button>
      </div>
    </div>
  );
}