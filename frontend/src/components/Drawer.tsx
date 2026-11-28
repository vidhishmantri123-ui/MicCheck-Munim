import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  Home,
  Info,
  Menu,
  Package,
  Settings as SettingsIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';
import { LanguageToggle } from './LanguageToggle';
import { SettingsDialog } from './SettingsDialog';

const GITHUB_URL = 'https://github.com/vidhishmantri123-ui/munim';
const APP_VERSION = '0.5.0';

function useDrawerFocus(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () =>
      node
        ? Array.from(
            node.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          )
        : [];
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);
  return ref;
}

export function DrawerButton() {
  const { t } = useT();
  const { voiceReplies, toggleVoiceReplies } = useVoice();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const location = useLocation();
  const trapRef = useDrawerFocus(open, () => setOpen(false));

  // Close the drawer on route change.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const navItems = [
    { to: '/', label: t('nav.home'), icon: Home, end: true },
    { to: '/ledger', label: t('nav.ledger'), icon: BookOpen, end: false },
    { to: '/today', label: t('nav.today'), icon: CalendarDays, end: false },
    { to: '/stock', label: t('nav.stock'), icon: Package, end: false },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('nav.menu')}
        className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-ink hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Menu size={22} aria-hidden="true" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="absolute inset-0 bg-ink/40" />
          <div
            ref={trapRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.menu')}
            tabIndex={-1}
            className="absolute left-0 top-0 h-full w-72 max-w-[85vw] bg-white shadow-xl flex flex-col animate-[slideRight_0.2s_ease-out] focus:outline-none"
            style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="flex items-center justify-between p-4 border-b border-slate-200">
              <span className="text-lg font-bold text-primary">{t('app.name')}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('settings.close')}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {navItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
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

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setSettingsOpen(true);
                }}
                className="flex items-center gap-3 min-h-[44px] w-full px-3.5 py-2.5 rounded-xl text-sm font-medium text-muted hover:bg-surface hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <SettingsIcon size={20} aria-hidden="true" />
                <span>{t('settings.title')}</span>
              </button>

              <div className="pt-2">
                <LanguageToggle />
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={voiceReplies}
                onClick={toggleVoiceReplies}
                className="flex items-center gap-3 min-h-[44px] w-full px-3.5 py-2.5 rounded-xl text-sm font-medium text-muted hover:bg-surface hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {voiceReplies ? (
                  <Volume2 size={20} aria-hidden="true" />
                ) : (
                  <VolumeX size={20} aria-hidden="true" />
                )}
                <span>{t('voice.replies')}</span>
              </button>
            </nav>

            <div className="p-4 border-t border-slate-200 text-xs text-muted">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] hover:text-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
              >
                <Info size={14} aria-hidden="true" />
                {t('settings.version', { version: APP_VERSION })}
              </a>
            </div>
          </div>
        </div>
      )}

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}