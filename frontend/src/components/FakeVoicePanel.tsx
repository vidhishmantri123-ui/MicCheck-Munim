import { useEffect, useState } from 'react';
import { useT } from '../i18n/I18nProvider';
import { useVoice } from '../voice/VoiceProvider';
import {
  getTransitions,
  isDebugEnabled,
  onTransitions,
  type Transition,
} from '../voice/fakeVoice';

export function FakeVoicePanel() {
  const { t } = useT();
  const { fakeVoice, emitFake, lastParseJson, status } = useVoice();
  const [text, setText] = useState('');
  const [transitions, setTransitions] = useState<Transition[]>(getTransitions());
  const [showDebug, setShowDebug] = useState(false);

  useEffect(() => onTransitions(setTransitions), []);

  if (!fakeVoice) return null;

  const submit = () => {
    const value = text.trim();
    if (!value) return;
    emitFake(value);
    setText('');
  };

  return (
    <div className="fixed bottom-2 left-2 right-2 z-40 mx-auto max-w-2xl rounded-2xl border-2 border-dashed border-slate-300 bg-white/95 p-3 shadow-lg backdrop-blur">
      <p className="text-xs font-semibold text-muted mb-2">
        {t('fake.title')} · <span className="text-primary">{status}</span>
      </p>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
          placeholder={t('fake.placeholder')}
          className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
        <button
          type="button"
          onClick={submit}
          className="min-h-[44px] rounded-xl bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-700"
        >
          {t('fake.say')}
        </button>
      </div>

      {transitions.length > 0 && (
        <div className="mt-2 max-h-16 overflow-auto text-[11px] text-muted">
          <span className="font-semibold">{t('fake.transitions')}: </span>
          {transitions
            .slice(0, 6)
            .map((tr) => `${tr.from}→${tr.to}`)
            .join('  ')}
        </div>
      )}

      {isDebugEnabled() && lastParseJson && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowDebug((v) => !v)}
            className="text-[11px] font-semibold text-primary underline"
          >
            {t('debug.parse')}
          </button>
          {showDebug && (
            <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-slate-900 p-2 text-[10px] text-slate-100">
              {lastParseJson}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}