import type { ReactNode } from 'react';
import { useT } from '../i18n/I18nProvider';
import { BottomTabBar } from './BottomTabBar';
import { DebugBar } from './DebugBar';
import { FakeVoicePanel } from './FakeVoicePanel';
import { LanguageToggle } from './LanguageToggle';
import { OfflineBanner } from './OfflineBanner';
import { SettingsButton } from './SettingsDialog';
import { Sidebar } from './Sidebar';
import { StatusDot } from './StatusDot';

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useT();

  return (
    <div className="min-h-screen bg-white text-ink flex flex-col md:flex-row">
      <Sidebar />

      <header className="md:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg font-bold tracking-tight text-primary truncate">
            {t('app.name')}
          </span>
          <StatusDot />
        </div>
        <div className="flex items-center gap-1">
          <LanguageToggle />
          <SettingsButton />
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-8">
        <div className="max-w-5xl mx-auto px-4 py-6 md:px-8 md:py-8">
          <OfflineBanner />
          {children}
        </div>
      </main>

      <BottomTabBar />
      <FakeVoicePanel />
      <DebugBar />
    </div>
  );
}
