import { Loader2, Mic, Square } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';

interface MicButtonProps {
  size?: 'md' | 'lg';
  onClick?: () => void;
  className?: string;
}

export function MicButton({
  size = 'lg',
  onClick,
  className = '',
}: MicButtonProps) {
  const { t } = useT();
  const { status, micTap } = useVoice();

  const listening = status === 'listening';
  const parsing = status === 'parsing' || status === 'committing';
  const speaking = status === 'answering' || status === 'awaiting_confirmation';

  const dimensions =
    size === 'lg' ? 'h-24 w-24' : 'h-14 w-14 shadow-lg ring-4 ring-white';
  const iconSize = size === 'lg' ? 36 : 24;

  const ring = listening
    ? 'ring-4 ring-primary/40 animate-pulse'
    : speaking
      ? 'ring-4 ring-primary-tint'
      : '';

  return (
    <button
      type="button"
      onClick={onClick ?? micTap}
      aria-label={t('home.micAria')}
      aria-pressed={listening}
      className={`relative inline-flex items-center justify-center rounded-full text-white transition-all shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/40 active:scale-95 ${dimensions} ${ring} ${
        speaking ? 'bg-primary-dark' : 'bg-primary hover:bg-primary-dark'
      } ${className}`}
    >
      {parsing ? (
        <Loader2 size={iconSize} className="animate-spin" aria-hidden="true" />
      ) : listening ? (
        <Square size={iconSize - 4} strokeWidth={2.2} aria-hidden="true" />
      ) : (
        <Mic size={iconSize} strokeWidth={2.2} aria-hidden="true" />
      )}
    </button>
  );
}