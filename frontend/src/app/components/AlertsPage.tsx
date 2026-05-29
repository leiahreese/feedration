// src/app/components/AlertsPage.tsx
// Threshold slider + notification toggles are unchanged UI-wise,
// but the "Recent Notifications" panel now shows real alert history
// fetched from the device via useFeedData.

import { AlertCircle, CheckCircle } from 'lucide-react';
import { Slider } from '@radix-ui/react-slider';
import { Switch } from '@radix-ui/react-switch';
import { useState } from 'react';
import { useFeedData, FeedReading } from '../../hooks/useFeedData';

function formatAlertTime(r: FeedReading): string {
  if (!r.isoTime) return `${Math.round(r.timestamp / 60_000)} min since boot`;
  const d = new Date(r.isoTime);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? `Today ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
      ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function buildNotification(r: FeedReading) {
  if (r.eventType === 'Refilled') {
    return { Icon: CheckCircle, color: '#1D9E75', title: 'Info — Container refilled', description: 'System reset to 100%' };
  }
  if (r.alertFeedLow && r.alertWaterLow) {
    return { Icon: AlertCircle, color: '#E24B4A', title: 'Critical — Feed AND water low', description: 'Buzzer + LED active' };
  }
  if (r.alertFeedLow) {
    const pct = Math.round((r.feedWeightGrams / 30_000) * 100);
    return { Icon: AlertCircle, color: '#E24B4A', title: `Critical — Ration at ${pct}%`, description: 'Buzzer activated' };
  }
  return { Icon: AlertCircle, color: '#EF9F27', title: `Warning — Water at ${r.waterPercent}%`, description: 'LED indicator on' };
}

export function AlertsPage() {
  const { alerts, loading } = useFeedData();
  const [threshold,     setThreshold]     = useState([20]);
  const [buzzerEnabled, setBuzzerEnabled] = useState(true);
  const [ledEnabled,    setLedEnabled]    = useState(true);
  const [pushEnabled,   setPushEnabled]   = useState(true);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-[24px] font-semibold text-[#2C2C2A]">Alert Settings</h1>
        <p className="text-[14px] text-[#888780] mt-1">Configure threshold levels and notification preferences</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left — Threshold config (UI only; saving would need a /api/config endpoint) */}
        <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7]">
          <h3 className="text-[18px] font-semibold text-[#2C2C2A] mb-6">Ration Alert Threshold</h3>

          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[14px] text-[#888780]">Threshold Level</span>
              <span className="text-[18px] font-semibold text-[#BA7517]">{threshold[0]}%</span>
            </div>
            <Slider
              value={threshold}
              onValueChange={setThreshold}
              max={50} min={0} step={1}
              className="relative flex items-center w-full h-5 touch-none select-none"
            >
              <span className="relative h-2 w-full grow overflow-hidden rounded-full bg-[#F1EFE8]">
                <span className="absolute h-full bg-[#EF9F27]" style={{ width: `${(threshold[0] / 50) * 100}%` }} />
              </span>
              <span className="block h-5 w-5 rounded-full border-2 border-[#BA7517] bg-white ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" />
            </Slider>
            <p className="text-[12px] text-[#888780] mt-3">
              Alert triggers when feed drops below {threshold[0]}% ({(30 * threshold[0] / 100).toFixed(1)} kg)
            </p>
          </div>

          {[
            { label: 'Enable Local Buzzer Alert',    state: buzzerEnabled, setter: setBuzzerEnabled },
            { label: 'Enable LED Indicator',          state: ledEnabled,    setter: setLedEnabled    },
            { label: 'Push Dashboard Notification',   state: pushEnabled,   setter: setPushEnabled   },
          ].map(({ label, state, setter }) => (
            <div key={label} className="flex items-center justify-between py-3 border-b border-[#F1EFE8] last:border-0">
              <label className="text-[14px] text-[#2C2C2A]">{label}</label>
              <Switch
                checked={state}
                onCheckedChange={setter}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${state ? 'bg-[#BA7517]' : 'bg-[#D3D1C7]'}`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${state ? 'translate-x-6' : 'translate-x-1'}`} />
              </Switch>
            </div>
          ))}

          <button className="w-full mt-6 bg-[#BA7517] text-white rounded-[8px] h-[40px] font-medium hover:bg-[#854F0B] transition-colors">
            Save Threshold Settings
          </button>
        </div>

        {/* Right — Live notification log */}
        <div className="bg-white rounded-[12px] p-6 border-[0.5px] border-[#D3D1C7]">
          <h3 className="text-[18px] font-semibold text-[#2C2C2A] mb-6">Recent Notifications</h3>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-[#F5F4F0] rounded-[6px] animate-pulse" />
              ))}
            </div>
          ) : alerts.length === 0 ? (
            <div className="text-center py-8 text-[#888780] text-[14px]">
              <CheckCircle size={32} className="mx-auto mb-2 text-[#1D9E75]" />
              No alerts recorded yet
            </div>
          ) : (
            <div className="space-y-4">
              {alerts.slice(0, 6).map((r, idx) => {
                const { Icon, color, title, description } = buildNotification(r);
                return (
                  <div key={idx} className="border-l-4 pl-4 py-3" style={{ borderColor: color }}>
                    <div className="flex items-start gap-3">
                      <Icon size={18} style={{ color, marginTop: '2px', flexShrink: 0 }} />
                      <div className="flex-1">
                        <p className="text-[14px] font-medium text-[#2C2C2A]">{title}</p>
                        <p className="text-[12px] text-[#888780] mt-1">{description}</p>
                        <p className="text-[12px] text-[#888780] mt-1">{formatAlertTime(r)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
