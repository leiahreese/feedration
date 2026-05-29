import { useState } from 'react';
import { Navigation } from './components/Navigation';
import { Dashboard } from './components/Dashboard';
import { HistoryPage } from './components/HistoryPage';
import { AlertsPage } from './components/AlertsPage';

export default function App() {
  const [activeTab, setActiveTab] = useState('Dashboard');

  const renderContent = () => {
    switch (activeTab) {
      case 'Dashboard':
        return <Dashboard />;
      case 'History':
        return <HistoryPage />;
      case 'Alerts':
        return <AlertsPage />;
      case 'Settings':
        return (
          <div className="bg-white rounded-[12px] p-8 border-[0.5px] border-[#D3D1C7] text-center">
            <h2 className="text-[24px] font-semibold text-[#2C2C2A] mb-2">Settings</h2>
            <p className="text-[14px] text-[#888780]">General settings and system configuration coming soon.</p>
          </div>
        );
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F4F0]">
      <Navigation activeTab={activeTab} onTabChange={setActiveTab} />
      <main className="max-w-[1400px] mx-auto p-6">
        {renderContent()}
      </main>
    </div>
  );
}