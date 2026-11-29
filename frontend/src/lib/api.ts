export type ApiErrorCode = 'timeout' | 'offline' | 'server' | 'network' | 'http';

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: ApiErrorCode;

  constructor(
    message: string,
    status: number,
    body?: unknown,
    code: ApiErrorCode = 'http',
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

// Base path for the backend API. Defaults to the same-origin `/api` (used by the
// Vite dev proxy and the Docker nginx reverse proxy). Set VITE_API_BASE at build
// time to point a deployed frontend at a separately hosted backend. A trailing
// slash is trimmed so `${API_BASE}/health` never becomes `//health`.
const API_BASE = (
  (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api'
).replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 8000;

/** Map an ApiError code to an i18n key for user-facing messages. */
export function errorKey(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'timeout':
        return 'error.timeout';
      case 'offline':
        return 'error.offline';
      case 'server':
        return 'error.server';
      case 'network':
        return 'error.network';
      default:
        return 'error.generic';
    }
  }
  return 'error.generic';
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const maxAttempts = method === 'GET' ? 2 : 1;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    // Per-attempt timeout, linked to any caller-provided signal.
    const controller = new AbortController();
    const external = options.signal ?? undefined;
    const onExternalAbort = () => controller.abort();
    if (external) {
      if (external.aborted) controller.abort();
      else external.addEventListener('abort', onExternalAbort);
    }
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${API_BASE}${normalizedPath}`, {
        ...options,
        method,
        headers,
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: unknown = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
      }

      if (!response.ok) {
        const errBody =
          typeof parsed === 'object' && parsed !== null && 'error' in parsed
            ? (parsed as { error: { message?: string } }).error
            : undefined;
        const message =
          errBody?.message ??
          (typeof parsed === 'object' &&
          parsed !== null &&
          'detail' in parsed &&
          typeof (parsed as { detail: unknown }).detail === 'string'
            ? (parsed as { detail: string }).detail
            : `Request failed with status ${response.status}`);
        const code: ApiErrorCode =
          response.status >= 500 ? 'server' : 'http';
        // Retry server errors once on GET.
        if (code === 'server' && attempt + 1 < maxAttempts) {
          lastError = new ApiError(message, response.status, parsed, code);
          await sleep(300);
          continue;
        }
        throw new ApiError(message, response.status, parsed, code);
      }

      return parsed as T;
    } catch (err) {
      // Caller-initiated abort (e.g. superseded request) must propagate as-is.
      if (external?.aborted) throw err;
      const code: ApiErrorCode =
        err instanceof ApiError
          ? err.code
          : controller.signal.aborted
            ? 'timeout'
            : typeof navigator !== 'undefined' && !navigator.onLine
              ? 'offline'
              : 'network';
      const wrapped =
        err instanceof ApiError
          ? err
          : new ApiError((err as Error).message ?? 'Request failed', 0, undefined, code);
      if (attempt + 1 < maxAttempts && code !== 'offline') {
        lastError = wrapped;
        await sleep(300);
        continue;
      }
      throw wrapped;
    } finally {
      clearTimeout(timer);
      if (external) external.removeEventListener('abort', onExternalAbort);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new ApiError('Request failed', 0, undefined, 'network');
}

/* ------------------------------------------------------------------ */
/* Response shapes – mirror the Phase 2 backend exactly.              */
/* ------------------------------------------------------------------ */

export type Language = 'en' | 'hi' | 'mr';

export type Intent =
  | 'udhaar'
  | 'repayment'
  | 'expense'
  | 'stock_in'
  | 'stock_out'
  | 'query_balance'
  | 'query_summary'
  | 'query_stock'
  | 'query_outstanding'
  | 'unknown';

export interface CustomerParam {
  id: number | null;
  name: string;
  spoken_name: string;
  is_new: boolean;
}

export interface ItemNames {
  en: string;
  hi: string;
  mr: string;
}

export interface ItemParam {
  id: number | null;
  name: string;
  is_new: boolean;
  names?: ItemNames | null;
}

export interface ParseParams {
  customer?: CustomerParam | null;
  amount?: number | null;
  label?: string | null;
  item?: ItemParam | null;
  quantity?: number | null;
  unit?: string | null;
}

export interface Candidate {
  id: number;
  name: string;
  balance: number;
}

export interface ConfirmInfo {
  key: string;
  params: Record<string, string | number>;
}

export interface ParseResponse {
  intent: Intent;
  confidence: number;
  normalized_text: string;
  params: ParseParams;
  missing: string[];
  candidates: Candidate[];
  needs_confirmation: boolean;
  confirm: ConfirmInfo | null;
  source?: 'rules' | 'ai';
  ai?: { used: boolean; reason?: string | null };
  unclear?: string[];
}

export interface AiStatus {
  configured: boolean;
  enabled: boolean;
  provider: string;
}

export interface AnswerInfo {
  key: string;
  params: Record<string, string | number>;
}

export interface ActivityItem {
  id: number;
  kind: 'udhaar' | 'repayment' | 'expense' | 'stock_in' | 'stock_out';
  params: Record<string, string | number>;
  amount?: number | null;
  created_at: string;
}

export interface CommitResponse {
  ok: boolean;
  intent: Intent;
  duplicate: boolean;
  warning?: string | null;
  result: Record<string, unknown>;
  answer: AnswerInfo;
  activity_item: ActivityItem | null;
}

export interface QueryResponse {
  answer: AnswerInfo;
  data: Record<string, unknown> | null;
}

export interface ActivityResponse {
  items: ActivityItem[];
}

/* ------------------------------------------------------------------ */
/* Typed endpoint helpers                                             */
/* ------------------------------------------------------------------ */

export interface ParseContext {
  intent: string;
  params: Record<string, unknown>;
}

export function parse(
  body: {
    text: string;
    lang?: Language;
    expect?: 'amount' | 'customer' | 'item' | 'quantity';
    context?: ParseContext;
  },
  signal?: AbortSignal,
): Promise<ParseResponse> {
  return apiFetch<ParseResponse>('/parse', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  });
}

export function commit(
  body: {
    request_id: string;
    intent: string;
    params: Record<string, unknown>;
  },
  signal?: AbortSignal,
): Promise<CommitResponse> {
  return apiFetch<CommitResponse>('/commit', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  });
}

export function query(
  body: { intent: string; params?: Record<string, unknown> },
  signal?: AbortSignal,
): Promise<QueryResponse> {
  return apiFetch<QueryResponse>('/query', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  });
}

export function getActivity(
  limit = 20,
  signal?: AbortSignal,
): Promise<ActivityResponse> {
  return apiFetch<ActivityResponse>(`/activity?limit=${limit}`, { signal });
}

export function seed(
  replace = false,
  profile = 'default',
  signal?: AbortSignal,
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/seed?replace=${replace}&profile=${profile}`, {
    method: 'POST',
    signal,
  });
}

export function reset(signal?: AbortSignal): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/reset', { method: 'POST', signal });
}

export function getAiStatus(signal?: AbortSignal): Promise<AiStatus> {
  return apiFetch<AiStatus>('/ai/status', { signal });
}