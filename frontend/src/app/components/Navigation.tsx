import { Bell, Wheat } from 'lucide-react';
import { useState } from 'react';
import { NotificationDropdown } from './NotificationDropdown';
import { UserDropdown } from './UserDropdown';

const navItems = ['Dashboard', 'History', 'Alerts', 'Settings'];

interface NavigationProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export function Navigation({ activeTab, onTabChange }: NavigationProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <nav className="bg-white border-b-[0.5px] border-[#D3D1C7] h-[60px] px-6">
      <div className="h-full flex items-center justify-between max-w-[1400px] mx-auto">
        {/* Left - Logo */}
        <div className="flex items-center gap-3">
          <Wheat size={28} className="text-[#BA7517]" />
          <span className="font-bold text-[18px] text-[#2C2C2A]">FeedRation Monitor</span>
        </div>

        {/* Center - Navigation Tabs */}
        <div className="flex items-center gap-8">
          {navItems.map((item) => (
            <button
              key={item}
              onClick={() => onTabChange(item)}
              className={`text-[14px] pb-1 transition-colors relative ${
                activeTab === item
                  ? 'text-[#BA7517] font-medium'
                  : 'text-[#888780] hover:text-[#2C2C2A]'
              }`}
            >
              {item}
              {activeTab === item && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2px] bg-[#BA7517]" />
              )}
            </button>
          ))}
        </div>

        {/* Right - Bell + Avatar */}
        <div className="flex items-center gap-4">
          <div className="relative">
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowUserMenu(false);
              }}
              className="relative hover:opacity-70 transition-opacity"
            >
              <Bell size={20} className="text-[#888780]" />
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-[#E24B4A] rounded-full" />
            </button>
            {showNotifications && (
              <NotificationDropdown onClose={() => setShowNotifications(false)} />
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => {
                setShowUserMenu(!showUserMenu);
                setShowNotifications(false);
              }}
              className="w-9 h-9 bg-[#BA7517] rounded-full flex items-center justify-center hover:bg-[#854F0B] transition-colors"
            >
              <span className="text-white text-[14px] font-medium">FW</span>
            </button>
            {showUserMenu && (
              <UserDropdown onClose={() => setShowUserMenu(false)} />
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
