import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch, errorKey } from '../lib/api';

/* ----------------------------- types ----------------------------- */

export interface CustomerRow {
  id: number;
  name: string;
  balance: number;
  last_activity_at: string | null;
}
export interface CustomersResponse {
  customers: CustomerRow[];
  total_outstanding: number;
  counts?: { customers: number; owing: number } | null;
}
export interface ItemRow {
  id: number;
  name: string;
  names?: { en: string; hi: string; mr: string } | null;
  quantity: number;
  unit: string;
  low_threshold: number;
  is_low: boolean;
  price?: number | null;
}
export interface StockResponse {
  items: ItemRow[];
}
export interface Summary {
  date: string;
  credit_given: number;
  collected: number;
  expenses: number;
  net: number;
  transactions_count: number;
  total_outstanding: number;
}
export interface ActivityItemDto {
  id: number;
  kind: 'udhaar' | 'repayment' | 'expense' | 'stock_in' | 'stock_out';
  params: Record<string, string | number>;
  amount?: number | null;
  created_at: string;
}
export interface ActivityResponse {
  items: ActivityItemDto[];
}

interface DataContextValue {
  /** Bumped after every successful commit; screens refetch when it changes. */
  version: number;
  refresh: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(() => ({ version, refresh }), [version, refresh]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within a DataProvider');
  return ctx;
}

/* --------------------------- fetch hook --------------------------- */

export interface Resource<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

function useResource<T>(path: string, version: number): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    apiFetch<T>(path, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (err.name === 'AbortError') return;
        setError(errorKey(err));
        setLoading(false);
      });
    return () => controller.abort();
  }, [path, version, nonce]);

  const refetch = useCallback(() => setNonce((n) => n + 1), []);
  return { data, loading, error, refetch };
}

/* --------------------------- public hooks -------------------------- */

export function useCustomers(q = ''): Resource<CustomersResponse> {
  const { version } = useData();
  const dq = useDebounced(q, 250);
  return useResource<CustomersResponse>(
    `/customers?q=${encodeURIComponent(dq)}`,
    version,
  );
}

export function useStock(q = ''): Resource<StockResponse> {
  const { version } = useData();
  const dq = useDebounced(q, 250);
  return useResource<StockResponse>(
    `/stock?q=${encodeURIComponent(dq)}`,
    version,
  );
}

export function useSummaryToday(): Resource<Summary> {
  const { version } = useData();
  return useResource<Summary>('/summary/today', version);
}

export function useActivity(limit = 20): Resource<ActivityResponse> {
  const { version } = useData();
  return useResource<ActivityResponse>(`/activity?limit=${limit}`, version);
}