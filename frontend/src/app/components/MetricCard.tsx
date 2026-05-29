import { ReactNode } from 'react';

interface MetricCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  subtitle: string;
  valueColor?: string;
  showProgress?: boolean;
  progressPercent?: number;
  showPulse?: boolean;
}

export function MetricCard({
  icon,
  label,
  value,
  subtitle,
  valueColor = '#BA7517',
  showProgress = false,
  progressPercent = 0,
  showPulse = false,
}: MetricCardProps) {
  return (
    <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7]">
      <div className="flex items-start gap-3 mb-3">
        <div className="text-[#EF9F27]">{icon}</div>
        <div className="flex-1">
          <div className="text-[12px] text-[#888780] mb-1">{label}</div>
          <div className="flex items-center gap-2">
            <div className="text-[28px] font-bold" style={{ color: valueColor }}>
              {value}
            </div>
            {showPulse && (
              <div className="w-2 h-2 bg-[#1D9E75] rounded-full animate-pulse" />
            )}
          </div>
          <div className="text-[12px] text-[#888780] mt-1">{subtitle}</div>
        </div>
      </div>
      {showProgress && (
        <div className="w-full h-1.5 bg-[#FAEEDA] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#EF9F27] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}
    </div>
  );
}
