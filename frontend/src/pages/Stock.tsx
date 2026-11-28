import { Card } from '../components/Card';
import { useT } from '../i18n/I18nProvider';

export function Stock() {
  const { t } = useT();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-ink">{t('stock.title')}</h1>
      <Card>
        <p className="text-sm text-muted leading-relaxed">{t('stock.empty')}</p>
      </Card>
    </div>
  );
}
