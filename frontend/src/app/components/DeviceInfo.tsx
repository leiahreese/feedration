// src/app/components/DeviceInfo.tsx
// Displays live sensor metadata from the ESP32 payload.
// Shows current broiler stage, per-session targets, and last dispense.

import { FeedReading } from '../../hooks/useFeedData';

interface Props {
  latest:  FeedReading | null;
  loading: boolean;
}

const STAGE_COLORS: Record<string, string> = {
  Starter:  '#1D9E75',
  Grower:   '#EF9F27',
  Finisher: '#E24B4A',
};

export function DeviceInfo({ latest, loading }: Props) {
  const stageColor = latest ? (STAGE_COLORS[latest.stage] ?? '#888780') : '#888780';

  const rows = [
    { label: 'Device',          value: 'ESP32 Node #1' },
    { label: 'Sensor',          value: 'Load Cell (HX711 × 2)' },
    {
      label: 'Broiler stage',
      value: loading ? '…' : latest?.stage ?? '—',
      color: stageColor,
    },
    {
      label: 'Chick weight',
      value: loading ? '…' : latest ? `${latest.chickWeightGrams.toFixed(0)} g` : '—',
    },
    {
      label: 'Target feed / session',
      value: loading ? '…' : latest ? `${latest.targetFeedGrams.toFixed(0)} g` : '—',
    },
    {
      label: 'Target water / session',
      value: loading ? '…' : latest ? `${latest.targetWaterML.toFixed(0)} mL` : '—',
    },
    {
      label: 'Last dispensed feed',
      value: loading ? '…' : latest ? `${latest.lastDispensedFeed.toFixed(1)} g` : '—',
    },
    {
      label: 'Last dispensed water',
      value: loading ? '…' : latest ? `${latest.lastDispensedWater.toFixed(0)} mL` : '—',
    },
    {
      label: 'Water level',
      value: loading ? '…' : latest ? `${latest.waterPercent}%` : '—',
      color: latest?.alertWaterLow ? '#E24B4A' : undefined,
    },
  ];

  return (
    <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7]">
      <h3 className="text-[18px] font-semibold text-[#2C2C2A] mb-4">Device &amp; Sensor Info</h3>

      <div className="space-y-3">
        {rows.map((item, index) => (
          <div key={index} className="flex justify-between items-start">
            <span className="text-[14px] text-[#888780]">{item.label}:</span>
            <span
              className="text-[14px] font-medium text-right"
              style={{ color: item.color ?? '#2C2C2A' }}
            >
              {item.value}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-[#F1EFE8] flex flex-wrap gap-2">
        <div
          className="inline-flex items-center px-3 py-1.5 border border-[#BA7517] text-[#BA7517] rounded-full text-[12px] font-medium"
        >
          Edge Computing: Active
        </div>
        {latest?.alertFeedLow && (
          <div className="inline-flex items-center px-3 py-1.5 border border-[#E24B4A] text-[#E24B4A] rounded-full text-[12px] font-medium">
            ⚠ Feed Low
          </div>
        )}
        {latest?.alertWaterLow && (
          <div className="inline-flex items-center px-3 py-1.5 border border-[#EF9F27] text-[#EF9F27] rounded-full text-[12px] font-medium">
            ⚠ Water Low
          </div>
        )}
      </div>
    </div>
  );
}
