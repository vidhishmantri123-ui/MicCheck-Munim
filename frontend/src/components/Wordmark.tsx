import { useT } from '../i18n/I18nProvider';

/**
 * Munim wordmark: a small rupee-in-a-mic glyph plus the product name.
 * Pure SVG + text so it scales crisply and inherits the theme color.
 */
export function Wordmark({ className = '' }: { className?: string }) {
  const { t } = useT();
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        className="h-9 w-9 shrink-0"
        role="img"
        aria-label={t('app.name')}
      >
        <rect width="40" height="40" rx="11" fill="#16A34A" />
        {/* mic capsule */}
        <rect x="15" y="9" width="10" height="16" rx="5" fill="#FFFFFF" />
        {/* mic stand */}
        <path
          d="M12 20a8 8 0 0 0 16 0"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="20"
          y1="28"
          x2="20"
          y2="32"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="15.5"
          y1="32"
          x2="24.5"
          y2="32"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-xl font-bold tracking-tight text-primary">
        {t('app.name')}
      </span>
    </span>
  );
}