import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';

/** Shows a banner when the browser is offline or the backend is unreachable. */
export function OfflineBanner() {
  const { t } = useT();
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (!offline) return null;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
      <WifiOff size={16} className="shrink-0" aria-hidden="true" />
      <span>{t('common.offline')}</span>
    </div>
  );
}