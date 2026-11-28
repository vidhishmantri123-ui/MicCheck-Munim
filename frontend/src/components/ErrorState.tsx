import { AlertTriangle } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-owed/30 bg-red-50 px-6 py-10 text-center">
      <AlertTriangle size={28} className="text-owed" aria-hidden="true" />
      <p className="text-sm text-owed">{t('error.generic')}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[44px] rounded-xl bg-owed px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-owed"
        >
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}