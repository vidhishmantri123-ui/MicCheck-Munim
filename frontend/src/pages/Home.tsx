import { Card } from '../components/Card';
import { MicButton } from '../components/MicButton';
import { useT } from '../i18n/I18nProvider';

export function Home() {
  const { t } = useT();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
      <Card className="flex flex-col items-center text-center py-10 px-6 bg-surface">
        <h1 className="text-xl md:text-2xl font-semibold text-ink leading-snug mb-8">
          {t('home.greeting')}
        </h1>

        <div className="mb-4">
          <MicButton size="lg" />
        </div>

        <p className="text-base font-medium text-ink mb-1">
          {t('home.tapToSpeak')}
        </p>
        <p className="text-sm text-muted">{t('home.placeholder')}</p>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-ink mb-3">
          {t('home.recentActivity')}
        </h2>
        <p className="text-sm text-muted leading-relaxed">
          {t('home.emptyActivity')}
        </p>
      </Card>
    </div>
  );
}
