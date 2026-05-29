// src/app/components/Dashboard.tsx
// Wired to live ESP32 / Node.js data via useFeedData hook.
// All hardcoded values replaced with real sensor readings.

import { MetricCard }      from './MetricCard';
import { DailyUsageChart } from './DailyUsageChart';
import { RationGauge }     from './RationGauge';
import { AlertEvents }     from './AlertEvents';
import { DeviceInfo }      from './DeviceInfo';
import { Container, Droplets, Clock, Wifi, WifiOff } from 'lucide-react';
import { useFeedData } from '../../hooks/useFeedData';

const CONTAINER_GRAMS = 30_000; // 30 kg

export function Dashboard() {
  const { latest, history, alerts, loading, error, refill } = useFeedData();

  // ── Derived display values ──────────────────────────────────
  const feedKg       = latest ? (latest.feedWeightGrams / 1000).toFixed(1) : '—';
  const feedPct      = latest ? Math.round((latest.feedWeightGrams / CONTAINER_GRAMS) * 100) : 0;
  const waterPct     = latest?.waterPercent ?? 0;
  const isOnline     = !error && !loading;

  // Consumed today: first log entry minus current (newest-first list)
  const firstToday   = history[history.length - 1];
  const consumedKg   = firstToday && latest
    ? Math.max(0, (firstToday.feedWeightGrams - latest.feedWeightGrams) / 1000).toFixed(1)
    : '—';

  // Estimated refill hours: remaining / average consumption rate
  const estimatedHrs = (() => {
    if (!latest || history.length < 2) return '—';
    const oldest = history[history.length - 1];
    const newest = history[0];
    const dtMs   = (newest.timestamp - oldest.timestamp) || 1;
    const dtHrs  = dtMs / 3_600_000;
    const rateGramsPerHr = (oldest.feedWeightGrams - newest.feedWeightGrams) / dtHrs;
    if (rateGramsPerHr <= 0) return '—';
    return `~${Math.round(latest.feedWeightGrams / rateGramsPerHr)} hrs`;
  })();

  const lastSync = latest
    ? (() => {
        const secs = Math.round((Date.now() - latest.timestamp) / 1000);
        if (secs < 60)  return `${secs}s ago`;
        if (secs < 3600) return `${Math.round(secs / 60)} min ago`;
        return `${Math.round(secs / 3600)} hr ago`;
      })()
    : 'no data';

  return (
    <div>
      {/* Offline / error banner */}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-[8px] bg-[#FFEAEA] border border-[#E24B4A] text-[#E24B4A] text-[13px] flex items-center gap-2">
          <WifiOff size={16} />
          Cannot reach device — showing last known data. ({error})
        </div>
      )}

      {/* Row 1 - Summary Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MetricCard
          icon={<Container size={24} />}
          label="Remaining Ration"
          value={loading ? '…' : `${feedPct}%`}
          subtitle={loading ? 'Loading…' : `${feedKg} kg of 30 kg`}
          valueColor="#BA7517"
          showProgress={!loading}
          progressPercent={feedPct}
        />
        <MetricCard
          icon={<Droplets size={24} />}
          label="Water Level"
          value={loading ? '…' : `${waterPct}%`}
          subtitle={latest?.alertWaterLow ? '⚠ Water low' : 'Level OK'}
          valueColor={latest?.alertWaterLow ? '#E24B4A' : '#1D9E75'}
          showProgress={!loading}
          progressPercent={waterPct}
        />
        <MetricCard
          icon={<Clock size={24} />}
          label="Est. Refill"
          value={loading ? '…' : estimatedHrs}
          subtitle={loading ? '' : `Consumed today: ${consumedKg} kg`}
          valueColor="#2C2C2A"
        />
        <MetricCard
          icon={isOnline ? <Wifi size={24} /> : <WifiOff size={24} />}
          label="Device Status"
          value={loading ? '…' : isOnline ? 'Online' : 'Offline'}
          subtitle={loading ? '' : `Last sync: ${lastSync}`}
          valueColor={isOnline ? '#1D9E75' : '#E24B4A'}
          showPulse={isOnline}
        />
      </div>

      {/* Row 2 - Chart and Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <div className="lg:col-span-2">
          <DailyUsageChart history={history} loading={loading} />
        </div>
        <div className="lg:col-span-1">
          <RationGauge
            feedWeightGrams={latest?.feedWeightGrams ?? 0}
            loading={loading}
            onRefill={refill}
          />
        </div>
      </div>

      {/* Row 3 - Alerts and Device Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AlertEvents alerts={alerts} loading={loading} />
        <DeviceInfo latest={latest} loading={loading} />
      </div>
    </div>
  );
}
