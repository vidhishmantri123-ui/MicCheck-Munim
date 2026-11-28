import { useT, type Language } from '../i18n/I18nProvider';

const OPTIONS: { code: Language; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हिं' },
  { code: 'mr', label: 'मरा' },
];

export function LanguageToggle() {
  const { lang, setLang, t } = useT();

  return (
    <div
      role="group"
      aria-label={t('lang.label')}
      className="inline-flex items-center rounded-xl bg-slate-100 p-1 gap-0.5 border border-slate-200"
    >
      {OPTIONS.map((option) => {
        const active = lang === option.code;
        return (
          <button
            key={option.code}
            type="button"
            aria-pressed={active}
            onClick={() => setLang(option.code)}
            className={`min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
              active
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted hover:text-ink hover:bg-white/60'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
