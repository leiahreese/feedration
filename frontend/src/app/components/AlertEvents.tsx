// src/app/components/AlertEvents.tsx
// Renders live alert entries from useFeedData instead of hardcoded array.

import { Bell, AlertCircle, CheckCircle, RefreshCw } from 'lucide-react';
import { FeedReading } from '../../hooks/useFeedData';

interface Props {
  alerts:  FeedReading[];
  loading: boolean;
}

function formatTime(r: FeedReading): string {
  if (r.isoTime) {
    const d = new Date(r.isoTime);
    const today = new Date();
    const isToday = d.toDateString() === today.toDateString();
    return isToday
      ? `Today, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) +
        ` ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return `${Math.round(r.timestamp / 60_000)} min since boot`;
}

function alertLabel(r: FeedReading): { message: string; color: string; Icon: typeof AlertCircle } {
  if (r.eventType === 'Refilled') {
    return { message: 'Container refilled — reset to 100%', color: '#1D9E75', Icon: CheckCircle };
  }
  if (r.alertFeedLow && r.alertWaterLow) {
    return { message: `Feed AND water critically low`, color: '#E24B4A', Icon: AlertCircle };
  }
  if (r.alertFeedLow) {
    const pct = Math.round((r.feedWeightGrams / 30_000) * 100);
    return { message: `Low feed alert — ${pct}% (${(r.feedWeightGrams / 1000).toFixed(1)} kg)`, color: '#E24B4A', Icon: AlertCircle };
  }
  return { message: `Water level low — ${r.waterPercent}%`, color: '#EF9F27', Icon: AlertCircle };
}

export function AlertEvents({ alerts, loading }: Props) {
  return (
    <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7]">
      <div className="flex items-center gap-2 mb-4">
        <h3 className="text-[18px] font-semibold text-[#2C2C2A]">Alert Events</h3>
        <Bell size={16} className="text-[#888780]" />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-[#F5F4F0] rounded-[6px] animate-pulse" />
          ))}
        </div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-8 text-[#888780] text-[14px]">
          <CheckCircle size={32} className="mx-auto mb-2 text-[#1D9E75]" />
          No alerts — all systems normal
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.slice(0, 5).map((alert, idx) => {
            const { message, color, Icon } = alertLabel(alert);
            return (
              <div key={idx} className="flex items-start gap-3 pb-3 border-b border-[#F1EFE8] last:border-0">
                <Icon size={18} style={{ color, marginTop: '2px', flexShrink: 0 }} />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] text-[#2C2C2A]">{message}</p>
                  <p className="text-[12px] text-[#888780] mt-1">{formatTime(alert)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-[#F1EFE8]">
        <span className="text-[12px] text-[#888780]">
          <RefreshCw size={12} className="inline mr-1" />
          Auto-refreshes every 30 s
        </span>
      </div>
    </div>
  );
}
