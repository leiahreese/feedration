// src/app/components/DailyUsageChart.tsx
// Now accepts `history` from useFeedData instead of hardcoded arrays.

import {
  AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { FeedReading } from '../../hooks/useFeedData';

interface Props {
  history: FeedReading[];
  loading: boolean;
}

export function DailyUsageChart({ history, loading }: Props) {
  // Build chart data from the live history array (newest first → reverse for chart)
  const chartData = [...history]
    .reverse()
    .slice(-24) // last 24 readings
    .map((r) => ({
      time: r.isoTime
        ? new Date(r.isoTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : `${Math.round(r.timestamp / 60_000)}m`,
      remaining: parseFloat((r.feedWeightGrams / 1000).toFixed(2)),
    }));

  // Fallback skeleton data while loading
  const displayData = loading || chartData.length === 0
    ? [{ time: '—', remaining: 0 }]
    : chartData;

  return (
    <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7]">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h3 className="text-[18px] font-semibold text-[#2C2C2A]">Feed Level — Live</h3>
          <p className="text-[12px] text-[#888780] mt-1">
            {loading ? 'Loading data…' : `Last ${chartData.length} readings`}
          </p>
        </div>
      </div>

      <div className="mt-4 w-full" style={{ height: '220px', minHeight: '220px' }}>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={displayData}>
            <defs>
              <linearGradient id="colorRemaining" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#EF9F27" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#FAEEDA" stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1EFE8" />
            <XAxis
              dataKey="time"
              tick={{ fill: '#888780', fontSize: 11 }}
              axisLine={{ stroke: '#D3D1C7' }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fill: '#888780', fontSize: 12 }}
              axisLine={{ stroke: '#D3D1C7' }}
              domain={[0, 30]}
              label={{ value: 'kg', angle: -90, position: 'insideLeft', fill: '#888780', fontSize: 12 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid #D3D1C7',
                borderRadius: '8px',
                fontSize: '12px',
              }}
              formatter={(value: number) => [`${value} kg`, 'Remaining']}
            />
            {/* Low-ration alert line at 6 kg (20% of 30 kg) */}
            <ReferenceLine
              y={6}
              stroke="#E24B4A"
              strokeDasharray="5 5"
              label={{ value: 'Low alert', position: 'right', fill: '#E24B4A', fontSize: 11 }}
            />
            <Area
              type="monotone"
              dataKey="remaining"
              stroke="#EF9F27"
              strokeWidth={2}
              fill="url(#colorRemaining)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center gap-4 mt-4 pt-4 border-t border-[#F1EFE8]">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#EF9F27]" />
          <span className="text-[12px] text-[#888780]">Remaining</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-0.5 bg-[#E24B4A]" style={{ width: '12px' }} />
          <span className="text-[12px] text-[#888780]">Alert threshold</span>
        </div>
      </div>
    </div>
  );
}
