import { useState } from 'react';
import { MicOff, X } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';

export function VoiceBanner() {
  const { t } = useT();
  const { supported, hint } = useVoice();
  const [dismissed, setDismissed] = useState(false);

  if (supported && !hint) return null;

  return (
    <div className="space-y-2">
      {!supported && !dismissed && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
          <MicOff size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="flex-1">{t('voice.unsupported')}</p>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={t('voice.dismiss')}
            className="shrink-0 rounded-lg p-1 hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {hint && (
        <div className="rounded-2xl border border-owed/30 bg-red-50 p-4 text-sm text-owed">
          {hint === 'voice.micBlocked.body' ? (
            <div>
              <p className="font-semibold mb-1">{t('voice.micBlocked.title')}</p>
              <p>{t('voice.micBlocked.body')}</p>
            </div>
          ) : (
            <p>{t(hint)}</p>
          )}
        </div>
      )}
    </div>
  );
}