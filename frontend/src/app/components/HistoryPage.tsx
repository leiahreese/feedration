// src/app/components/HistoryPage.tsx
// Pulls live log entries from /api/history via useFeedData.
// Bar chart now shows actual daily consumption grouped from readings.

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Download } from 'lucide-react';
import { useFeedData, FeedReading } from '../../hooks/useFeedData';

const CONTAINER_GRAMS = 30_000;

// Group readings by day and sum consumed grams (delta between consecutive readings)
function buildDailyData(history: FeedReading[]) {
  const dayMap: Record<string, number> = {};
  const sorted = [...history].reverse(); // oldest first
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const delta = prev.feedWeightGrams - curr.feedWeightGrams;
    if (delta <= 0) continue; // skip refills
    const dateKey = curr.isoTime
      ? new Date(curr.isoTime).toLocaleDateString('en-US', { weekday: 'short' })
      : `T-${i}`;
    dayMap[dateKey] = (dayMap[dateKey] ?? 0) + delta / 1000;
  }
  return Object.entries(dayMap).map(([day, consumption]) => ({
    day,
    consumption: parseFloat(consumption.toFixed(2)),
  }));
}

function formatDate(r: FeedReading): string {
  if (r.isoTime) return new Date(r.isoTime).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  return `${r.timestamp}ms`;
}
function formatTime(r: FeedReading): string {
  if (r.isoTime) return new Date(r.isoTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return '—';
}

function exportCSV(history: FeedReading[]) {
  const header = 'Date,Time,Feed (g),Feed (%),Water (%),Stage,Event\n';
  const rows = history.map((r) => {
    const pct = Math.round((r.feedWeightGrams / CONTAINER_GRAMS) * 100);
    return [
      formatDate(r), formatTime(r),
      r.feedWeightGrams.toFixed(0), pct, r.waterPercent,
      r.stage, r.eventType ?? 'Normal',
    ].join(',');
  });
  const blob = new Blob([header + rows.join('\n')], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), { href: url, download: 'feedration-history.csv' });
  a.click();
  URL.revokeObjectURL(url);
}

export function HistoryPage() {
  const { history, loading } = useFeedData();
  const dailyData = buildDailyData(history);

  return (
    <div>
      {/* Header */}
      <div className="flex items-end justify-between mb-6">
        <div>
          <h1 className="text-[24px] font-semibold text-[#2C2C2A]">Feed Usage History</h1>
          <p className="text-[14px] text-[#888780] mt-1">Live log from device — last {history.length} entries</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => exportCSV(history)}
            disabled={loading || history.length === 0}
            className="px-4 py-2 border border-[#BA7517] text-[#BA7517] rounded-[8px] text-[14px] font-medium hover:bg-[#FAEEDA] transition-colors flex items-center gap-2 disabled:opacity-40"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7] mb-4">
        <h3 className="text-[18px] font-semibold text-[#2C2C2A] mb-4">Daily Consumption</h3>
        {loading ? (
          <div className="h-[260px] bg-[#F5F4F0] rounded-[8px] animate-pulse" />
        ) : (
          <div className="w-full" style={{ height: '260px', minHeight: '260px' }}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={dailyData.length ? dailyData : [{ day: 'No data', consumption: 0 }]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1EFE8" />
                <XAxis dataKey="day" tick={{ fill: '#888780', fontSize: 12 }} axisLine={{ stroke: '#D3D1C7' }} />
                <YAxis
                  tick={{ fill: '#888780', fontSize: 12 }}
                  axisLine={{ stroke: '#D3D1C7' }}
                  label={{ value: 'kg', angle: -90, position: 'insideLeft', fill: '#888780', fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: 'white', border: '1px solid #D3D1C7', borderRadius: '8px', fontSize: '12px' }}
                  formatter={(value: number) => [`${value} kg`, 'Consumed']}
                />
                <Bar dataKey="consumption" fill="#EF9F27" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Usage Log Table */}
      <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7]">
        <h3 className="text-[18px] font-semibold text-[#2C2C2A] mb-4">Usage Log</h3>
        {loading ? (
          <div className="space-y-2">
            {[1,2,3,4,5].map((i) => (
              <div key={i} className="h-10 bg-[#F5F4F0] rounded-[6px] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#D3D1C7]">
                  {['Date','Time','Feed (kg)','Feed (%)','Water (%)','Stage','Chick (g)','Event'].map((h) => (
                    <th key={h} className="text-left py-3 px-4 text-[12px] font-semibold text-[#888780] uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((log, index) => {
                  const pct      = Math.round((log.feedWeightGrams / CONTAINER_GRAMS) * 100);
                  const eventTag = log.eventType === 'Refilled'
                    ? { label: 'Refilled',  cls: 'bg-[#E6F7F1] text-[#1D9E75]' }
                    : (log.alertFeedLow || log.alertWaterLow)
                    ? { label: 'Low Alert', cls: 'bg-[#FFEAEA] text-[#E24B4A]' }
                    : { label: 'Normal',    cls: 'bg-[#FAEEDA] text-[#BA7517]' };

                  return (
                    <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-[#F5F4F0]'}>
                      <td className="py-3 px-4 text-[14px] text-[#2C2C2A]">{formatDate(log)}</td>
                      <td className="py-3 px-4 text-[14px] text-[#2C2C2A]">{formatTime(log)}</td>
                      <td className="py-3 px-4 text-[14px] text-[#2C2C2A]">{(log.feedWeightGrams / 1000).toFixed(2)}</td>
                      <td className="py-3 px-4 text-[14px] text-[#2C2C2A]">{pct}%</td>
                      <td className="py-3 px-4 text-[14px] text-[#2C2C2A]">{log.waterPercent}%</td>
                      <td className="py-3 px-4 text-[14px] text-[#2C2C2A]">{log.stage}</td>
                      <td className="py-3 px-4 text-[14px] text-[#2C2C2A]">{log.chickWeightGrams.toFixed(0)}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex px-3 py-1 rounded-full text-[12px] font-medium ${eventTag.cls}`}>
                          {eventTag.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
