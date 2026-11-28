import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { I18nProvider } from './i18n/I18nProvider';
import { DataProvider } from './data/DataProvider';
import { VoiceProvider } from './voice/VoiceProvider';
import { Home } from './pages/Home';
import { Ledger } from './pages/Ledger';
import { Stock } from './pages/Stock';
import { Today } from './pages/Today';

export function App() {
  return (
    <I18nProvider>
      <ErrorBoundary>
        <DataProvider>
          <VoiceProvider>
            <BrowserRouter>
              <AppShell>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/ledger" element={<Ledger />} />
                  <Route path="/today" element={<Today />} />
                  <Route path="/stock" element={<Stock />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppShell>
            </BrowserRouter>
          </VoiceProvider>
        </DataProvider>
      </ErrorBoundary>
    </I18nProvider>
  );
}

export default App;