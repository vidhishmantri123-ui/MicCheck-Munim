import { useVoice } from '../voice/VoiceProvider';

/** Shows the last spoken string, language and voice when ?debug=1 is present. */
export function DebugBar() {
  const { lastSpoken, card } = useVoice();
  const enabled =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';
  if (!enabled) return null;
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-ink/90 text-white text-[11px] font-mono px-3 py-1.5 space-y-0.5 pointer-events-none">
      <div className="truncate">
        <span className="text-emerald-300">spoken:</span> {lastSpoken?.text ?? '(none)'}
      </div>
      <div className="truncate">
        <span className="text-emerald-300">lang:</span> {lastSpoken?.lang ?? '-'} ·{' '}
        <span className="text-emerald-300">voice:</span>{' '}
        {lastSpoken?.voiceName ?? 'none'} ·{' '}
        <span className="text-emerald-300">fallback:</span>{' '}
        {lastSpoken ? String(lastSpoken.usedFallback) : '-'}
      </div>
      {card && (
        <div className="truncate">
          <span className="text-emerald-300">source:</span> {card.source ?? 'rules'} ·{' '}
          <span className="text-emerald-300">ai.reason:</span>{' '}
          {card.ai?.reason ?? '-'} ·{' '}
          <span className="text-emerald-300">unclear:</span>{' '}
          {card.unclear?.length ?? 0}
        </div>
      )}
    </div>
  );
}