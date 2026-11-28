/**
 * Pure voice-flow state machine. No side effects – the provider drives real
 * recognition / speech / network based on these transitions.
 */
export type VoiceStatus =
  | 'idle'
  | 'listening'
  | 'parsing'
  | 'asking'
  | 'awaiting_confirmation'
  | 'committing'
  | 'answering'
  | 'error';

export interface VoiceState {
  status: VoiceStatus;
}

export type ParseOutcome = 'confirm' | 'ask' | 'answer' | 'unknown';

export type VoiceEvent =
  | { type: 'MIC_TAP' }
  | { type: 'TRANSCRIPT_INTERIM' }
  | { type: 'TRANSCRIPT_FINAL' }
  | { type: 'TEXT_SUBMIT' }
  | { type: 'PARSE_OK'; next: ParseOutcome }
  | { type: 'PARSE_FAIL' }
  | { type: 'CONFIRM_YES' }
  | { type: 'CONFIRM_NO' }
  | { type: 'COMMIT_OK' }
  | { type: 'COMMIT_FAIL' }
  | { type: 'SPEECH_ERROR' }
  | { type: 'CANCEL' }
  | { type: 'TIMEOUT' };

export const initialVoiceState: VoiceState = { status: 'idle' };

export function voiceReducer(state: VoiceState, event: VoiceEvent): VoiceState {
  switch (event.type) {
    case 'MIC_TAP':
      // While listening, a tap stops it. Otherwise (idle / speaking / asking /
      // confirmation) it starts listening. Ignore while committing.
      if (state.status === 'committing') return state;
      return { status: state.status === 'listening' ? 'idle' : 'listening' };

    case 'TRANSCRIPT_INTERIM':
      return state.status === 'listening' ? state : state;

    case 'TRANSCRIPT_FINAL':
    case 'TEXT_SUBMIT':
      return { status: 'parsing' };

    case 'PARSE_OK':
      switch (event.next) {
        case 'confirm':
          return { status: 'awaiting_confirmation' };
        case 'ask':
          return { status: 'asking' };
        case 'answer':
        case 'unknown':
          return { status: 'answering' };
      }
      return state;

    case 'PARSE_FAIL':
      return { status: 'error' };

    case 'CONFIRM_YES':
      return state.status === 'awaiting_confirmation'
        ? { status: 'committing' }
        : state;

    case 'CONFIRM_NO':
      return { status: 'idle' };

    case 'COMMIT_OK':
      return { status: 'answering' };

    case 'COMMIT_FAIL':
      return { status: 'error' };

    case 'SPEECH_ERROR':
      return { status: 'error' };

    case 'CANCEL':
      return { status: 'idle' };

    case 'TIMEOUT':
      return { status: 'idle' };

    default:
      return state;
  }
}