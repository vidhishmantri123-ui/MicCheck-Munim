import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';

export function TranscriptBox() {
  const { t } = useT();
  const { status, interim, transcript } = useVoice();

  return (
    <div className="w-full space-y-2" aria-live="polite">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">
          {t(`state.${status}`)}
        </span>
        {status === 'listening' && (
          <span className="flex items-center gap-1 text-xs text-primary">
            <span className="flex h-3 items-end gap-0.5" aria-hidden="true">
              <span className="w-0.5 h-2 bg-primary animate-[bounce_0.8s_infinite]" />
              <span className="w-0.5 h-3 bg-primary animate-[bounce_0.8s_infinite_0.15s]" />
              <span className="w-0.5 h-1.5 bg-primary animate-[bounce_0.8s_infinite_0.3s]" />
            </span>
            {t('listening.label')}
          </span>
        )}
      </div>

      {transcript && (
        <div className="flex justify-end">
          <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary-tint px-4 py-2 text-sm text-primary-dark">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-primary-dark/70">
              {t('you.said')}
            </span>
            {transcript}
          </div>
        </div>
      )}

      {interim && (
        <div className="flex justify-end">
          <div className="max-w-[85%] rounded-2xl rounded-br-md bg-slate-100 px-4 py-2 text-sm text-muted italic">
            {interim}
          </div>
        </div>
      )}
    </div>
  );
}