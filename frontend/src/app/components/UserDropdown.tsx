import { User, Settings, LogOut, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface UserDropdownProps {
  onClose: () => void;
}

export function UserDropdown({ onClose }: UserDropdownProps) {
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
      className="absolute right-0 top-12 w-64 bg-white rounded-[12px] border border-[#D3D1C7] shadow-lg z-50"
    >
      <div className="p-4 border-b border-[#F1EFE8]">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-[#BA7517] rounded-full flex items-center justify-center">
            <span className="text-white text-[16px] font-medium">FW</span>
          </div>
          <div>
            <p className="text-[14px] font-semibold text-[#2C2C2A]">Farm Worker</p>
            <p className="text-[12px] text-[#888780]">worker@farm.com</p>
          </div>
        </div>
      </div>

      <div className="py-2">
        <button className="w-full px-4 py-3 flex items-center gap-3 hover:bg-[#F5F4F0] transition-colors text-left">
          <User size={18} className="text-[#888780]" />
          <span className="text-[14px] text-[#2C2C2A]">My Profile</span>
        </button>
        <button className="w-full px-4 py-3 flex items-center gap-3 hover:bg-[#F5F4F0] transition-colors text-left">
          <Settings size={18} className="text-[#888780]" />
          <span className="text-[14px] text-[#2C2C2A]">Account Settings</span>
        </button>
      </div>

      <div className="border-t border-[#F1EFE8] py-2">
        <button className="w-full px-4 py-3 flex items-center gap-3 hover:bg-[#F5F4F0] transition-colors text-left">
          <LogOut size={18} className="text-[#E24B4A]" />
          <span className="text-[14px] text-[#E24B4A]">Log Out</span>
        </button>
      </div>
    </div>
  );
}
