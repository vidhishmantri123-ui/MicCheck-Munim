import { NavLink } from 'react-router-dom';
import { BookOpen, CalendarDays, Home, Package } from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { LanguageToggle } from './LanguageToggle';
import { StatusDot } from './StatusDot';

export function Sidebar() {
  const { t } = useT();

  const navItems = [
    { to: '/', label: t('nav.home'), icon: Home, end: true },
    { to: '/ledger', label: t('nav.ledger'), icon: BookOpen, end: false },
    { to: '/today', label: t('nav.today'), icon: CalendarDays, end: false },
    { to: '/stock', label: t('nav.stock'), icon: Package, end: false },
  ];

  return (
    <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 border-r border-slate-200 bg-white min-h-screen p-5 justify-between">
      <div>
        <div className="flex items-center gap-2.5 px-2 mb-8">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white font-bold text-lg">
            M
          </span>
          <span className="text-xl font-bold tracking-tight text-primary">
            {t('app.name')}
          </span>
        </div>

        <nav aria-label="Sidebar navigation" className="space-y-1.5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isActive
                    ? 'bg-primary-tint text-primary-dark font-semibold'
                    : 'text-muted hover:bg-surface hover:text-ink'
                }`
              }
            >
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-4 pt-4 border-t border-slate-200">
        <LanguageToggle />
        <div className="px-1">
          <StatusDot />
        </div>
      </div>
    </aside>
  );
}
