import { NavLink, useNavigate } from 'react-router-dom';
import { BookOpen, CalendarDays, Home, Package } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';
import { MicButton } from './MicButton';

export function BottomTabBar() {
  const { t } = useT();
  const navigate = useNavigate();
  const { micTap } = useVoice();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center min-h-[44px] min-w-[56px] px-2 py-1 text-[11px] font-medium transition-colors rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
      isActive ? 'text-primary font-semibold' : 'text-muted hover:text-ink'
    }`;

  const startFromBar = () => {
    // Navigate and start listening in the same click so the browser allows the mic.
    navigate('/');
    micTap();
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 safe-bottom"
    >
      <div className="relative max-w-lg mx-auto grid grid-cols-5 items-center h-16 px-2">
        <NavLink to="/" end className={linkClass}>
          <Home size={20} aria-hidden="true" />
          <span className="mt-0.5">{t('nav.home')}</span>
        </NavLink>

        <NavLink to="/ledger" className={linkClass}>
          <BookOpen size={20} aria-hidden="true" />
          <span className="mt-0.5">{t('nav.ledger')}</span>
        </NavLink>

        <div className="flex items-center justify-center">
          <div className="-mt-7">
            <MicButton size="md" onClick={startFromBar} />
          </div>
        </div>

        <NavLink to="/today" className={linkClass}>
          <CalendarDays size={20} aria-hidden="true" />
          <span className="mt-0.5">{t('nav.today')}</span>
        </NavLink>

        <NavLink to="/stock" className={linkClass}>
          <Package size={20} aria-hidden="true" />
          <span className="mt-0.5">{t('nav.stock')}</span>
        </NavLink>
      </div>
    </nav>
  );
}
