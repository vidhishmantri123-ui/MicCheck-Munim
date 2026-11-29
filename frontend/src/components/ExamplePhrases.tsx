import { useT, type Language } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';

const PHRASES: Record<Language, string[]> = {
  en: [
    'Sharma ji ke 200 rupaye udhaar',
    'Ramesh paid 500 back',
    'aaj ka hisaab',
    'electricity bill 300 rupees',
    '10 kilo atta aaya',
  ],
  hi: [
    'शर्मा जी के 200 रुपये उधार',
    'रमेश ने 500 दिए',
    'आज का हिसाब',
    'आटा 10 किलो आया',
  ],
  mr: [
    'शर्मा जी ला 200 रुपये उधार',
    'रमेश यांनी 500 दिले',
    'आजचा हिशोब',
    'कणीक 10 किलो आले',
  ],
};

export function ExamplePhrases() {
  const { t, lang } = useT();
  const { submitText } = useVoice();

  return (
    <div className="w-full">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">
        {t('home.examples')}
      </p>
      <div className="flex flex-wrap gap-2">
        {PHRASES[lang].map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => submitText(phrase)}
            className="min-h-[44px] rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-ink hover:border-primary hover:bg-primary-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {phrase}
          </button>
        ))}
      </div>
    </div>
  );
}