import { Card } from '../components/Card';
import { useT } from '../i18n/I18nProvider';

export function Ledger() {
  const { t } = useT();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-ink">{t('ledger.title')}</h1>
      <Card>
        <p className="text-sm text-muted leading-relaxed">{t('ledger.empty')}</p>
      </Card>
    </div>
  );
}
