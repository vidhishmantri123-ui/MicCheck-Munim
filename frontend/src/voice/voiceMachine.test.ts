import { describe, expect, it } from 'vitest';
import {
  initialVoiceState,
  voiceReducer,
  type VoiceEvent,
  type VoiceState,
  type VoiceStatus,
} from './voiceMachine';

const STATUSES: VoiceStatus[] = [
  'idle',
  'listening',
  'parsing',
  'asking',
  'awaiting_confirmation',
  'committing',
  'answering',
  'error',
];

describe('voiceMachine', () => {
  it('starts idle', () => {
    expect(initialVoiceState.status).toBe('idle');
  });

  it('CANCEL returns to idle from every state', () => {
    for (const status of STATUSES) {
      const next = voiceReducer({ status }, { type: 'CANCEL' });
      expect(next.status).toBe('idle');
    }
  });

  it('MIC_TAP starts listening from idle', () => {
    expect(voiceReducer({ status: 'idle' }, { type: 'MIC_TAP' }).status).toBe(
      'listening',
    );
  });

  it('MIC_TAP while listening stops it', () => {
    expect(
      voiceReducer({ status: 'listening' }, { type: 'MIC_TAP' }).status,
    ).toBe('idle');
  });

  it('MIC_TAP while speaking starts listening (cancels speech)', () => {
    expect(
      voiceReducer({ status: 'answering' }, { type: 'MIC_TAP' }).status,
    ).toBe('listening');
    expect(
      voiceReducer({ status: 'awaiting_confirmation' }, { type: 'MIC_TAP' })
        .status,
    ).toBe('listening');
  });

  it('MIC_TAP is ignored while committing', () => {
    expect(
      voiceReducer({ status: 'committing' }, { type: 'MIC_TAP' }).status,
    ).toBe('committing');
  });

  it('TRANSCRIPT_FINAL and TEXT_SUBMIT go to parsing', () => {
    expect(
      voiceReducer({ status: 'listening' }, { type: 'TRANSCRIPT_FINAL' }).status,
    ).toBe('parsing');
    expect(
      voiceReducer({ status: 'idle' }, { type: 'TEXT_SUBMIT' }).status,
    ).toBe('parsing');
  });

  it('PARSE_OK maps outcomes to states', () => {
    const cases: [VoiceEvent, VoiceStatus][] = [
      [{ type: 'PARSE_OK', next: 'confirm' }, 'awaiting_confirmation'],
      [{ type: 'PARSE_OK', next: 'ask' }, 'asking'],
      [{ type: 'PARSE_OK', next: 'answer' }, 'answering'],
      [{ type: 'PARSE_OK', next: 'unknown' }, 'answering'],
    ];
    for (const [event, expected] of cases) {
      expect(voiceReducer({ status: 'parsing' }, event).status).toBe(expected);
    }
  });

  it('CONFIRM_YES only commits from awaiting_confirmation', () => {
    expect(
      voiceReducer({ status: 'awaiting_confirmation' }, { type: 'CONFIRM_YES' })
        .status,
    ).toBe('committing');
    expect(
      voiceReducer({ status: 'idle' }, { type: 'CONFIRM_YES' }).status,
    ).toBe('idle');
  });

  it('CONFIRM_NO returns to idle', () => {
    expect(
      voiceReducer({ status: 'awaiting_confirmation' }, { type: 'CONFIRM_NO' })
        .status,
    ).toBe('idle');
  });

  it('COMMIT_OK answers, COMMIT_FAIL errors', () => {
    expect(
      voiceReducer({ status: 'committing' }, { type: 'COMMIT_OK' }).status,
    ).toBe('answering');
    expect(
      voiceReducer({ status: 'committing' }, { type: 'COMMIT_FAIL' }).status,
    ).toBe('error');
  });

  it('PARSE_FAIL and SPEECH_ERROR go to error; TIMEOUT to idle', () => {
    expect(
      voiceReducer({ status: 'parsing' }, { type: 'PARSE_FAIL' }).status,
    ).toBe('error');
    expect(
      voiceReducer({ status: 'answering' }, { type: 'SPEECH_ERROR' }).status,
    ).toBe('error');
    expect(
      voiceReducer({ status: 'listening' }, { type: 'TIMEOUT' }).status,
    ).toBe('idle');
  });

  it('does not mutate the input state', () => {
    const state: VoiceState = { status: 'listening' };
    voiceReducer(state, { type: 'CANCEL' });
    expect(state.status).toBe('listening');
  });
});