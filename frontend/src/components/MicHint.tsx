import { useNavigate } from 'react-router-dom';
import { Mic } from 'lucide-react';
import { useVoice } from '../voice/VoiceProvider';

/**
 * A hint line with a mic button that navigates to Home and starts listening in
 * the same click (so the browser allows the microphone).
 */
export function MicHint({ text }: { text: string }) {
  const navigate = useNavigate();
  const { micTap } = useVoice();
  return (
    <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted">
      <span>{text}</span>
      <button
        type="button"
        onClick={() => {
          navigate('/');
          micTap();
        }}
        aria-label={text}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary text-white hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Mic size={18} aria-hidden="true" />
      </button>
    </div>
  );
}