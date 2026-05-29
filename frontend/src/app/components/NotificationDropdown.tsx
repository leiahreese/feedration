import { AlertCircle, CheckCircle, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface NotificationDropdownProps {
  onClose: () => void;
}

const notifications = [
  {
    id: 1,
    type: 'critical',
    icon: AlertCircle,
    color: '#E24B4A',
    message: 'Low ration alert triggered — 18%',
    time: '3:45 PM',
    unread: true,
  },
  {
    id: 2,
    type: 'warning',
    icon: AlertCircle,
    color: '#EF9F27',
    message: 'Ration dropped below 30%',
    time: '1:20 PM',
    unread: false,
  },
  {
    id: 3,
    type: 'success',
    icon: CheckCircle,
    color: '#1D9E75',
    message: 'Container refilled successfully',
    time: 'Yesterday',
    unread: false,
  },
];

export function NotificationDropdown({ onClose }: NotificationDropdownProps) {
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose();
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={dropdownRef}
      className="absolute right-0 top-12 w-80 bg-white rounded-[12px] border border-[#D3D1C7] shadow-lg z-50"
    >
      <div className="flex items-center justify-between p-4 border-b border-[#F1EFE8]">
        <h3 className="text-[16px] font-semibold text-[#2C2C2A]">Notifications</h3>
        <button
          onClick={onClose}
          className="text-[#888780] hover:text-[#2C2C2A] transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      <div className="max-h-96 overflow-y-auto">
        {notifications.map((notification) => {
          const IconComponent = notification.icon;
          return (
            <div
              key={notification.id}
              className={`p-4 border-b border-[#F1EFE8] hover:bg-[#F5F4F0] transition-colors cursor-pointer ${
                notification.unread ? 'bg-[#FAEEDA]/30' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <IconComponent
                  size={18}
                  style={{ color: notification.color, marginTop: '2px', flexShrink: 0 }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] text-[#2C2C2A]">{notification.message}</p>
                  <p className="text-[12px] text-[#888780] mt-1">{notification.time}</p>
                </div>
                {notification.unread && (
                  <div className="w-2 h-2 bg-[#E24B4A] rounded-full mt-1 flex-shrink-0" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-[#F1EFE8]">
        <button className="w-full text-[14px] text-[#BA7517] hover:underline font-medium">
          View All Notifications
        </button>
      </div>
    </div>
  );
}
