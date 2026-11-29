import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  commit as apiCommit,
  parse as apiParse,
  query as apiQuery,
  errorKey,
  type ActivityItem,
  type Candidate,
  type Intent,
  type ParseResponse,
} from '../lib/api';
import { useT, SPEECH_LANG_MAP, type Language } from '../i18n/I18nProvider';
import { useData } from '../data/DataProvider';
import { buildSpoken } from './speechText';
import { initialVoiceState, voiceReducer } from './voiceMachine';
import { useSpeechRecognition } from './useSpeechRecognition';
import { useSpeechSynthesis } from './useSpeechSynthesis';
import { classifyAlternatives } from './yesNo';
import {
  emitFakeTranscript,
  isFakeVoiceEnabled,
  onFakeTranscript,
  recordTransition,
} from './fakeVoice';
import { playError, playSuccess, playTick, setSoundsEnabled } from './sounds';

const ACTION_INTENTS: Intent[] = [
  'udhaar',
  'repayment',
  'expense',
  'stock_in',
  'stock_out',
];
const QUERY_INTENTS: Intent[] = [
  'query_balance',
  'query_summary',
  'query_stock',
  'query_outstanding',
];
const MAX_TEXT = 300;
const MAX_FOLLOWUPS = 2;
const MAX_YESNO_RETRIES = 2;

export interface PendingCard {
  request_id: string;
  intent: Intent;
  params: ParseResponse['params'];
  confirm: NonNullable<ParseResponse['confirm']>;
  source?: ParseResponse['source'];
  ai?: ParseResponse['ai'];
  unclear?: ParseResponse['unclear'];
}

export interface AnswerState {
  key: string;
  params: Record<string, string | number>;
  data?: Record<string, unknown> | null;
}

export type HeardOutcome = 'saved' | 'cancelled' | 'not_understood' | 'error' | 'pending';

export interface HeardEntry {
  id: number;
  text: string;
  lang: Language;
  at: number;
  outcome: HeardOutcome;
}

export interface ActivityEntry extends ActivityItem {
  _localId: string;
}

interface VoiceContextValue {
  status: string;
  interim: string;
  transcript: string;
  card: PendingCard | null;
  candidates: Candidate[];
  answer: AnswerState | null;
  error: string | null;
  hint: string | null;
  notice: string | null;
  warning: string | null;
  voiceNote: string | null;
  speaking: boolean;
  supported: boolean;
  voiceReplies: boolean;
  lastSpoken: { text: string; lang: string; voiceName: string | null; usedFallback: boolean } | null;
  lastHeard: HeardEntry | null;
  heard: HeardEntry[];
  toggleVoiceReplies: () => void;
  micTap: () => void;
  submitText: (text: string) => void;
  confirmYes: (cost?: number) => void;
  confirmNo: () => void;
  selectCandidate: (candidate: Candidate) => void;
  retryCommit: () => void;
  cancel: () => void;
  lastParseJson: string | null;
  activity: ActivityEntry[];
  fakeVoice: boolean;
  emitFake: (text: string) => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

function newRequestId(): string {
  const c = crypto as unknown as { randomUUID?: () => string };
  if (c.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function VoiceProvider({ children }: { children: ReactNode }) {
  const { t, lang } = useT();
  const { refresh } = useData();
  const [state, dispatch] = useReducer(voiceReducer, initialVoiceState);

  const [interim, setInterim] = useState('');
  const [transcript, setTranscript] = useState('');
  const [lastHeard, setLastHeard] = useState<HeardEntry | null>(null);
  const [heard, setHeard] = useState<HeardEntry[]>([]);
  const [card, setCard] = useState<PendingCard | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [answer, setAnswer] = useState<AnswerState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [lastParseJson, setLastParseJson] = useState<string | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [voiceReplies, setVoiceReplies] = useState<boolean>(() => {
    try {
      return localStorage.getItem('munim.voiceReplies') !== 'off';
    } catch {
      return true;
    }
  });

  const followUpsRef = useRef(0);
  const yesNoRetriesRef = useRef(0);
  const pendingSlotRef = useRef<string | null>(null);
  const pendingActionRef = useRef<PendingCard | null>(null);
  const committingRef = useRef(false);
  const lastInputWasVoiceRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const cardRef = useRef<PendingCard | null>(null);
  const candidatesRef = useRef<Candidate[]>([]);
  const statusRef = useRef(state.status);
  const voiceRepliesRef = useRef(voiceReplies);
  const langRef = useRef(lang);
  cardRef.current = card;
  candidatesRef.current = candidates;
  statusRef.current = state.status;
  voiceRepliesRef.current = voiceReplies;
  langRef.current = lang;

  const { speak, cancel: cancelSpeech, speaking, voiceNote, lastSpoken, hasExactVoice } =
    useSpeechSynthesis();

  const heardIdRef = useRef(0);
  const recordHeard = useCallback((text: string, fromVoice: boolean) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    heardIdRef.current += 1;
    const entry: HeardEntry = {
      id: heardIdRef.current,
      text: trimmed,
      lang: langRef.current,
      at: Date.now(),
      outcome: 'pending',
    };
    setLastHeard(entry);
    setHeard((prev) => [entry, ...prev].slice(0, 5));
    // A new utterance replaces the bubble only when recognition produces text.
    if (fromVoice) setTranscript(trimmed);
  }, []);

  const markHeard = useCallback((outcome: HeardOutcome) => {
    setLastHeard((prev) => (prev ? { ...prev, outcome } : prev));
    setHeard((prev) =>
      prev.map((h, i) => (i === 0 && h.outcome === 'pending' ? { ...h, outcome } : h)),
    );
  }, []);

  useEffect(() => {
    setSoundsEnabled(voiceReplies);
    try {
      localStorage.setItem('munim.voiceReplies', voiceReplies ? 'on' : 'off');
    } catch {
      /* ignore */
    }
  }, [voiceReplies]);

  useEffect(() => {
    recordTransition('', state.status);
  }, [state.status]);

  const say = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      if (!voiceRepliesRef.current) return Promise.resolve();
      const currentLang = langRef.current;
      const text = buildSpoken(t, key, params, currentLang);
      const speechLang = SPEECH_LANG_MAP[currentLang];
      // If the device has no Hindi/Marathi voice, offer a Latin-script variant
      // (currency word transliterated) so the engine does not mangle Devanagari.
      let latinText: string | undefined;
      if (currentLang !== 'en' && !hasExactVoice(speechLang)) {
        latinText = text.replace(/रुपये/g, t('speech.rupees'));
      }
      return speak(text, { lang: speechLang, latinText });
    },
    [t, speak, hasExactVoice],
  );

  const recognition = useSpeechRecognition({
    lang: SPEECH_LANG_MAP[lang],
    onInterim: (text) => setInterim(text),
    onFinal: (alternatives) => {
      setInterim('');
      handleUtteranceRef.current(alternatives[0], alternatives, true);
    },
    onError: (code) => {
      setHint(errorCodeToHint(code));
    },
    onEnd: () => setInterim(''),
  });

  const reopenMicAfterSpeech = useCallback(async () => {
    if (!lastInputWasVoiceRef.current) return;
    await new Promise((r) => setTimeout(r, 300));
    if (statusRef.current === 'awaiting_confirmation') {
      recognition.start();
    }
  }, [recognition]);

  /* ------------------------- pipeline steps ------------------------- */

  const runParse = useCallback(
    async (
      text: string,
      expect?: 'amount' | 'customer' | 'item' | 'quantity',
      context?: { intent: string; params: Record<string, unknown> },
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      dispatch({ type: 'TRANSCRIPT_FINAL' });
      setError(null);
      setHint(null);
      try {
        const resp = await apiParse(
          { text, lang: langRef.current, expect, context },
          controller.signal,
        );
        setLastParseJson(JSON.stringify(resp, null, 2));
        handleParseRef.current(resp, expect !== undefined);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError(errorKey(err));
        dispatch({ type: 'PARSE_FAIL' });
        playError();
      }
    },
    [],
  );

  const doQuery = useCallback(
    async (intent: Intent, params: Record<string, unknown>) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const resp = await apiQuery({ intent, params }, controller.signal);
        const ans: AnswerState = {
          key: resp.answer.key,
          params: resp.answer.params,
          data: resp.data,
        };
        setAnswer(ans);
        setCard(null);
        setCandidates([]);
        dispatch({ type: 'PARSE_OK', next: 'answer' });
        void say(ans.key, ans.params);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError(errorKey(err));
        dispatch({ type: 'PARSE_FAIL' });
        playError();
      }
    },
    [say],
  );

  const handleParse = useCallback(
    (resp: ParseResponse, isFollowup: boolean) => {
      // Ambiguous customer name → candidates.
      if (resp.candidates.length > 0) {
        setCandidates(resp.candidates);
        setCard(null);
        if (ACTION_INTENTS.includes(resp.intent) && resp.confirm) {
          pendingActionRef.current = {
            request_id: newRequestId(),
            intent: resp.intent,
            params: resp.params,
            confirm: resp.confirm,
          };
        }
        dispatch({ type: 'PARSE_OK', next: 'ask' });
        void say('ask.whichOne');
        return;
      }

      const isAction = ACTION_INTENTS.includes(resp.intent);
      const isQuery = QUERY_INTENTS.includes(resp.intent);

      if (isAction && resp.missing.length === 0 && resp.confirm) {
        const pending: PendingCard = {
          request_id: newRequestId(),
          intent: resp.intent,
          params: resp.params,
          confirm: resp.confirm,
          source: resp.source,
          ai: resp.ai,
          unclear: resp.unclear,
        };
        followUpsRef.current = 0;
        pendingSlotRef.current = null;
        pendingActionRef.current = null;
        setCard(pending);
        setCandidates([]);
        setAnswer(null);
        setWarning(null);
        dispatch({ type: 'PARSE_OK', next: 'confirm' });
        void say(resp.confirm.key, resp.confirm.params).then(() => {
          void reopenMicAfterSpeech();
        });
        return;
      }

      if (isAction && resp.missing.length > 0) {
        if (!isFollowup) followUpsRef.current = 0;
        if (followUpsRef.current >= MAX_FOLLOWUPS) {
          followUpsRef.current = 0;
          pendingSlotRef.current = null;
          dispatch({ type: 'PARSE_OK', next: 'unknown' });
          setAnswer({ key: 'unknown.title', params: {} });
          markHeard('not_understood');
          void say('ask.giveUp');
          return;
        }
        const slot = resp.missing[0];
        followUpsRef.current += 1;
        pendingSlotRef.current = slot;
        setCard(null);
        dispatch({ type: 'PARSE_OK', next: 'ask' });
        void say(`ask.${slot}`).then(() => {
          void reopenMicAfterSpeech();
        });
        return;
      }

      if (isQuery) {
        void doQuery(resp.intent, resp.params as Record<string, unknown>);
        return;
      }

      // Unknown
      setCard(null);
      setCandidates([]);
      dispatch({ type: 'PARSE_OK', next: 'unknown' });
      setAnswer({ key: 'unknown.title', params: {} });
      markHeard('not_understood');
      void say('unknown.title');
    },
    [doQuery, reopenMicAfterSpeech, say, markHeard],
  );

  const doCommit = useCallback(
    async (pending: PendingCard, cost?: number) => {
      if (committingRef.current) return;
      committingRef.current = true;
      dispatch({ type: 'CONFIRM_YES' });
      setError(null);
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const params: Record<string, unknown> = { ...pending.params };
      if (pending.intent === 'stock_in' && cost && cost > 0) {
        params.cost = cost;
      }
      try {
        const resp = await apiCommit(
          {
            request_id: pending.request_id,
            intent: pending.intent,
            params,
          },
          controller.signal,
        );
        playSuccess();
        setCard(null);
        markHeard('saved');
        setWarning(resp.warning ?? null);
        dispatch({ type: 'COMMIT_OK' });

        let answerKey = resp.answer.key;
        let answerParams = resp.answer.params;
        if (
          pending.intent === 'repayment' &&
          typeof resp.result.balance === 'number' &&
          (resp.result.balance as number) <= 0
        ) {
          answerKey = 'commit.repayment.done.clear';
          answerParams = { name: String(resp.answer.params.name ?? '') };
        }
        setAnswer({ key: answerKey, params: answerParams, data: resp.result });

        if (resp.activity_item && !resp.duplicate) {
          setActivity((prev) => [
            { ...resp.activity_item!, _localId: `${resp.activity_item!.id}-${Date.now()}` },
            ...prev.filter(
              (e) =>
                !(
                  e.id === resp.activity_item!.id &&
                  e.kind === resp.activity_item!.kind
                ),
            ),
          ]);
        }
        refresh();

        void say(answerKey, answerParams).then(() => {
          if (resp.warning) {
            const wkey =
              resp.warning === 'overpaid'
                ? 'warning.overpaid'
                : resp.warning === 'unit_mismatch'
                  ? 'warning.unit_mismatch'
                  : 'warning.stock_clamped';
            const shortfall = Math.max(
              0,
              Number(pending.params.quantity ?? 0) -
                Number(resp.result.quantity ?? 0),
            );
            void say(wkey, { shortfall, unit: String(pending.params.unit ?? '') });
          }
        });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        playError();
        markHeard('error');
        setError(errorKey(err));
        dispatch({ type: 'COMMIT_FAIL' });
      } finally {
        committingRef.current = false;
      }
    },
    [refresh, say, markHeard],
  );

  const confirmYes = useCallback((cost?: number) => {
    const pending = cardRef.current;
    if (!pending || committingRef.current || statusRef.current === 'committing')
      return;
    void doCommit(pending, cost);
  }, [doCommit]);

  const confirmNo = useCallback(() => {
    setCard(null);
    setCandidates([]);
    setWarning(null);
    markHeard('cancelled');
    dispatch({ type: 'CONFIRM_NO' });
    cancelSpeech();
    recognition.abort();
    void say('confirm.dismissed');
  }, [cancelSpeech, recognition, say, markHeard]);

  const selectCandidate = useCallback(
    (candidate: Candidate) => {
      const pending = cardRef.current ?? pendingActionRef.current;
      setCandidates([]);
      if (pending) {
        const params = {
          ...pending.params,
          customer: {
            id: candidate.id,
            name: candidate.name,
            spoken_name: candidate.name,
            is_new: false,
          },
        };
        const nextCard: PendingCard = { ...pending, params };
        pendingActionRef.current = null;
        setCard(nextCard);
        dispatch({ type: 'PARSE_OK', next: 'confirm' });
        void say(pending.confirm.key, pending.confirm.params);
        return;
      }
      dispatch({ type: 'PARSE_OK', next: 'answer' });
    },
    [say],
  );

  const retryCommit = useCallback(() => {
    const pending = cardRef.current;
    if (pending) void doCommit(pending);
  }, [doCommit]);

  const submitText = useCallback(
    (raw: string) => {
      let text = raw.trim();
      if (!text) return;
      if (text.length > MAX_TEXT) {
        text = text.slice(0, MAX_TEXT);
        setNotice('error.oversize');
      }
      lastInputWasVoiceRef.current = false;
      setTranscript(raw);
      recordHeard(text, false);
      setInterim('');
      setError(null);
      setHint(null);

      // Follow-up answer to a missing slot (typed).
      if (statusRef.current === 'asking' && pendingSlotRef.current) {
        const slot = pendingSlotRef.current as
          | 'amount'
          | 'customer'
          | 'item'
          | 'quantity';
        const ctx = {
          intent: pendingActionRef.current?.intent ?? lastIntentRef.current,
          params: (pendingActionRef.current?.params ??
            lastParamsRef.current) as Record<string, unknown>,
        };
        void runParse(text, slot, ctx);
        return;
      }

      // Candidate selection by typed name.
      if (statusRef.current === 'asking' && candidatesRef.current.length > 0) {
        const chosen = candidatesRef.current.find((c) =>
          text.toLowerCase().includes(c.name.toLowerCase()),
        );
        if (chosen) {
          selectCandidate(chosen);
          return;
        }
      }

      // A new utterance while a card is pending replaces it.
      if (
        cardRef.current &&
        (statusRef.current === 'awaiting_confirmation' ||
          statusRef.current === 'asking')
      ) {
        setNotice('notice.replaced');
        setCard(null);
        setCandidates([]);
      }
      setAnswer(null);
      followUpsRef.current = 0;
      pendingSlotRef.current = null;
      void runParse(text);
    },
    [runParse, selectCandidate, recordHeard],
  );

  const handleUtterance = useCallback(
    (text: string, alternatives: string[], fromVoice: boolean) => {
      lastInputWasVoiceRef.current = fromVoice;
      recordHeard(text, fromVoice);
      const currentStatus = statusRef.current;

      if (currentStatus === 'awaiting_confirmation' && cardRef.current) {
        const decision = classifyAlternatives(alternatives);
        if (decision === 'yes') {
          confirmYes();
          return;
        }
        if (decision === 'no') {
          confirmNo();
          return;
        }
        if (yesNoRetriesRef.current < MAX_YESNO_RETRIES) {
          yesNoRetriesRef.current += 1;
          void say('ask.retryYesNo').then(() => {
            void reopenMicAfterSpeech();
          });
        }
        return;
      }

      if (currentStatus === 'asking' && candidatesRef.current.length > 0) {
        const chosen = candidatesRef.current.find((c) =>
          text.toLowerCase().includes(c.name.toLowerCase()),
        );
        if (chosen) {
          selectCandidate(chosen);
          return;
        }
      }

      if (currentStatus === 'asking' && pendingSlotRef.current) {
        setTranscript(text);
        const slot = pendingSlotRef.current as
          | 'amount'
          | 'customer'
          | 'item'
          | 'quantity';
        const ctx = {
          intent: cardRef.current?.intent ?? lastIntentRef.current,
          params: (cardRef.current?.params ??
            lastParamsRef.current) as Record<string, unknown>,
        };
        void runParse(text, slot, ctx);
        return;
      }

      // Normal flow.
      setTranscript(text);
      setInterim('');
      setAnswer(null);
      setError(null);
      setHint(null);
      void runParse(text);
    },
    [
      confirmNo,
      confirmYes,
      reopenMicAfterSpeech,
      runParse,
      say,
      selectCandidate,
    ],
  );

  const handleUtteranceRef = useRef(handleUtterance);
  handleUtteranceRef.current = handleUtterance;
  const handleParseRef = useRef(handleParse);
  handleParseRef.current = handleParse;
  const lastIntentRef = useRef<string>('unknown');
  const lastParamsRef = useRef<Record<string, unknown>>({});
  useEffect(() => {
    if (card) {
      lastIntentRef.current = card.intent;
      lastParamsRef.current = card.params as Record<string, unknown>;
    }
  }, [card]);

  const micTap = useCallback(() => {
    setError(null);
    setHint(null);
    if (statusRef.current === 'listening') {
      recognition.stop();
      dispatch({ type: 'MIC_TAP' });
      return;
    }
    // Cancel any ongoing speech and start listening.
    cancelSpeech();
    recognition.abort();
    setInterim('');
    lastInputWasVoiceRef.current = true;
    playTick();
    dispatch({ type: 'MIC_TAP' });
    recognition.start();
  }, [cancelSpeech, recognition]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    cancelSpeech();
    recognition.abort();
    setInterim('');
    setCard(null);
    setCandidates([]);
    if (cardRef.current || statusRef.current === 'awaiting_confirmation') {
      markHeard('cancelled');
    }
    dispatch({ type: 'CANCEL' });
  }, [cancelSpeech, recognition, markHeard]);

  // Fake voice source.
  useEffect(() => {
    if (!isFakeVoiceEnabled()) return;
    return onFakeTranscript((text) => {
      handleUtteranceRef.current(text, [text], false);
    });
  }, []);

  // Switching language mid-flow cancels the pending flow.
  useEffect(() => {
    cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognition.abort();
      cancelSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleVoiceReplies = useCallback(
    () => setVoiceReplies((v) => !v),
    [],
  );

  const value = useMemo<VoiceContextValue>(
    () => ({
      status: state.status,
      interim,
      transcript,
      card,
      candidates,
      answer,
      error,
      hint,
      notice,
      warning,
      voiceNote,
      speaking,
      supported: recognition.supported,
      voiceReplies,
      lastSpoken,
      lastHeard,
      heard,
      toggleVoiceReplies,
      micTap,
      submitText,
      confirmYes,
      confirmNo,
      selectCandidate,
      retryCommit,
      cancel,
      lastParseJson,
      activity,
      fakeVoice: isFakeVoiceEnabled(),
      emitFake: emitFakeTranscript,
    }),
    [
      state.status,
      interim,
      transcript,
      card,
      candidates,
      answer,
      error,
      hint,
      notice,
      warning,
      voiceNote,
      speaking,
      recognition.supported,
      voiceReplies,
      lastSpoken,
      lastHeard,
      heard,
      toggleVoiceReplies,
      micTap,
      submitText,
      confirmYes,
      confirmNo,
      selectCandidate,
      retryCommit,
      cancel,
      lastParseJson,
      activity,
    ],
  );

  return (
    <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>
  );
}

function errorCodeToHint(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'voice.micBlocked.body';
    case 'no-speech':
      return 'voice.noSpeech';
    case 'audio-capture':
      return 'voice.noMic';
    case 'network':
      return 'voice.network';
    case 'language-not-supported':
      return 'voice.langNotSupported';
    default:
      return 'voice.noSpeech';
  }
}

export function useVoice(): VoiceContextValue {
  const ctx = useContext(VoiceContext);
  if (!ctx) {
    throw new Error('useVoice must be used within a VoiceProvider');
  }
  return ctx;
}