// ─────────────────────────────────────────────────────────────
//  useFeedData.ts
//  Central data hook — polls the backend every 30 s and exposes
//  live sensor data to all dashboard components.
//
//  Works with BOTH architectures:
//    ESP32 self-hosted  → set VITE_API_BASE = http://<ESP32-IP>
//    Node.js + Firebase → set VITE_API_BASE = http://localhost:3000
//
//  Import in any component:
//    const { latest, history, alerts, loading, refill } = useFeedData();
// ─────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from 'react';

// ── Shape of one sensor reading (matches ESP32 + Node.js payloads) ──
export interface FeedReading {
  timestamp: number;           // ms since epoch (Node.js) or ms since boot (ESP32)
  isoTime?: string;            // ISO string — Node.js path only
  feedWeightGrams: number;
  chickWeightGrams: number;
  waterLevelRaw: number;
  waterPercent: number;
  stage: 'Starter' | 'Grower' | 'Finisher';
  stageIndex: number;
  targetFeedGrams: number;
  targetWaterML: number;
  lastDispensedFeed: number;
  lastDispensedWater: number;
  alertFeedLow: boolean;
  alertWaterLow: boolean;
  eventType?: 'Refilled';
}

export interface FeedDataState {
  latest:   FeedReading | null;
  history:  FeedReading[];
  alerts:   FeedReading[];
  loading:  boolean;
  error:    string | null;
  refill:   () => Promise<void>;
}

// ── Config ────────────────────────────────────────────────────
// Set VITE_API_BASE in your .env file.
// ESP32 self-hosted:   VITE_API_BASE=http://192.168.1.42
// Node.js + Firebase:  VITE_API_BASE=http://localhost:3000
const API_BASE = (import.meta.env.VITE_API_BASE as string) ?? 'http://192.168.1.42';
const POLL_MS  = 30_000; // poll every 30 seconds

async function apiFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${path}`);
  return res.json() as Promise<T>;
}

export function useFeedData(): FeedDataState {
  const [latest,  setLatest]  = useState<FeedReading | null>(null);
  const [history, setHistory] = useState<FeedReading[]>([]);
  const [alerts,  setAlerts]  = useState<FeedReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  // Fetch all three endpoints in parallel
  const fetchAll = useCallback(async () => {
    try {
      const [lat, hist, alrt] = await Promise.all([
        apiFetch<FeedReading>('/api/latest'),
        apiFetch<FeedReading[]>('/api/history?limit=50'),
        apiFetch<FeedReading[]>('/api/alerts?limit=20'),
      ]);
      setLatest(lat);
      setHistory(hist);
      setAlerts(alrt);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fetch failed');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + polling interval
  useEffect(() => {
    fetchAll();
    const id = setInterval(fetchAll, POLL_MS);
    return () => clearInterval(id);
  }, [fetchAll]);

  // Refill action — POST to backend, then refresh immediately
  const refill = useCallback(async () => {
    await fetch(`${API_BASE}/api/refill`, {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
    });
    await fetchAll();
  }, [fetchAll]);

  return { latest, history, alerts, loading, error, refill };
}
