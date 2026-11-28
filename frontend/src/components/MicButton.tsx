import { Mic } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';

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

  const dimensions =
    size === 'lg' ? 'h-24 w-24' : 'h-14 w-14 shadow-lg ring-4 ring-white';
  const iconSize = size === 'lg' ? 36 : 24;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('home.micAria')}
      className={`inline-flex items-center justify-center rounded-full bg-primary text-white hover:bg-primary-dark active:scale-95 transition-all shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/40 ${dimensions} ${className}`}
    >
      <Mic size={iconSize} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
