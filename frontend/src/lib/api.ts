export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

const API_BASE = '/api';

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${normalizedPath}`, {
    ...options,
    headers,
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
    throw new ApiError(message, response.status, parsed);
  }

  return parsed as T;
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

export function seed(replace = false, signal?: AbortSignal): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/seed?replace=${replace}`, {
    method: 'POST',
    signal,
  });
}