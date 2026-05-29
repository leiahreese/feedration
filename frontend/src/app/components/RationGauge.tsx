// src/app/components/RationGauge.tsx
// Accepts live feedWeightGrams from Dashboard instead of hardcoded 62%.
// "Mark as Refilled" button now calls the real API via the onRefill callback.

import { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

const CONTAINER_GRAMS = 30_000;
const THRESHOLD_PCT   = 20;

interface Props {
  feedWeightGrams: number;
  loading: boolean;
  onRefill: () => Promise<void>;
}

export function RationGauge({ feedWeightGrams, loading, onRefill }: Props) {
  const [refilling, setRefilling] = useState(false);

  const percentage  = loading ? 0 : Math.min(100, Math.round((feedWeightGrams / CONTAINER_GRAMS) * 100));
  const remainingKg = loading ? 0 : (feedWeightGrams / 1000);
  const thresholdKg = (CONTAINER_GRAMS * THRESHOLD_PCT) / 100 / 1000;

  const isLow    = percentage <= THRESHOLD_PCT && !loading;
  const gaugeClr = isLow ? '#E24B4A' : '#EF9F27';

  const data = [
    { name: 'Filled', value: percentage },
    { name: 'Empty',  value: 100 - percentage },
  ];

  const handleRefill = async () => {
    setRefilling(true);
    try { await onRefill(); }
    finally { setRefilling(false); }
  };

  return (
    <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7]">
      <h3 className="text-[18px] font-semibold text-[#2C2C2A] mb-4">Ration Level</h3>

      <div className="flex items-center justify-center mb-6">
        <div className="relative" style={{ width: '200px', height: '200px', minWidth: '200px', minHeight: '200px' }}>
          <ResponsiveContainer width={200} height={200}>
            <PieChart>
              <Pie
                data={data}
                cx="50%" cy="50%"
                startAngle={90} endAngle={-270}
                innerRadius={70} outerRadius={90}
                dataKey="value"
                stroke="none"
              >
                <Cell fill={gaugeClr} />
                <Cell fill="#F1EFE8" />
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-[32px] font-bold" style={{ color: gaugeClr }}>
              {loading ? '…' : `${percentage}%`}
            </div>
            <div className="text-[14px] text-[#888780]">
              {loading ? '' : `${remainingKg.toFixed(1)} kg`}
            </div>
          </div>
        </div>
      </div>

      {isLow && (
        <div className="mb-4 px-3 py-2 bg-[#FFEAEA] border border-[#E24B4A] text-[#E24B4A] text-[12px] rounded-[6px]">
          ⚠ Feed below alert threshold — refill soon!
        </div>
      )}

      <div className="space-y-3 mb-6">
        <div className="flex items-center justify-between">
          <span className="text-[14px] text-[#2C2C2A]">
            Threshold: {THRESHOLD_PCT}% ({thresholdKg} kg)
          </span>
          <span className="px-3 py-1 bg-[#FAEEDA] text-[#BA7517] rounded-full text-[12px] font-medium">
            Alert Set
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[14px] text-[#888780]">Container size: 30 kg</span>
        </div>
      </div>

      <button
        onClick={handleRefill}
        disabled={refilling || loading}
        className="w-full bg-[#BA7517] text-white rounded-[8px] h-[40px] font-medium hover:bg-[#854F0B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {refilling ? 'Marking as refilled…' : 'Mark as Refilled'}
      </button>
    </div>
  );
}
