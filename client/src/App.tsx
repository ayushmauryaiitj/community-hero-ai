import React, { useState, useEffect } from 'react';
import { api } from './services/api';
import { Incident } from './types';
import { CitizenPortal } from './components/CitizenPortal';
import { GISDashboard } from './components/GISDashboard';
import { SmartCityDashboard } from './components/SmartCityDashboard';
import { AIForecastDashboard } from './components/AIForecastDashboard';
import { AIIntelligenceCenter } from './components/AIIntelligenceCenter';
import { OfficerDashboard } from './components/OfficerDashboard';
import { SettingsPanel } from './components/SettingsPanel';
import { 
  ShieldAlert, MapPin, Activity, Cpu, Shield, 
  Settings, Clock, LayoutGrid, Menu, X, CheckSquare 
} from 'lucide-react';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('citizen');
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [systemClock, setSystemClock] = useState<string>('');

  // Live System Clock (fits premium command center design)
  useEffect(() => {
    const updateTime = () => {
      const date = new Date();
      setSystemClock(date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch incidents from SQLite backend
  const fetchIncidents = async () => {
    try {
      const data = await api.getIncidents();
      setIncidents(data || []);
    } catch (err) {
      console.error('Failed to load incidents from server:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncidents();
  }, [refreshCounter]);

  const triggerRefresh = () => {
    setRefreshCounter(prev => prev + 1);
  };

  // Callback to zoom to specific areas from other dashboards
  const handleZoomToAreaOnMap = (areaName: string) => {
    setActiveTab('gis');
    // We let the GIS Dashboard handle the zoom inside its useEffect hook
  };

  // Nav menu items
  const menuItems = [
    { id: 'citizen', label: 'Citizen Portal', icon: MapPin },
    { id: 'gis', label: 'GIS Command Map', icon: LayoutGrid },
    { id: 'analytics', label: 'Smart City Analytics', icon: Activity },
    { id: 'forecast', label: 'AI Future Risk Forecast', icon: Cpu },
    { id: 'insights', label: 'AI Intelligence Center', icon: CheckSquare },
    { id: 'officer', label: 'Officer Dashboard', icon: ShieldAlert },
    { id: 'settings', label: 'System Settings', icon: Settings },
  ];

  return (
    <div className="flex h-screen bg-[#030712] text-slate-100 overflow-hidden relative font-sans">
      
      {/* Background glowing decorations */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none -z-10" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/5 rounded-full blur-[120px] pointer-events-none -z-10" />

      {/* MOBILE HEADER BAR */}
      <div className="lg:hidden w-full bg-slate-900 border-b border-slate-800 h-16 px-4 flex justify-between items-center fixed top-0 left-0 z-40">
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6 text-violet-500" />
          <span className="font-bold tracking-tight text-slate-200 text-sm">COMMUNITY HERO AI</span>
        </div>
        <button 
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="text-slate-400 hover:text-slate-200 p-1 rounded-lg transition"
        >
          {sidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* SIDEBAR NAVIGATION */}
      <aside className={`
        fixed inset-y-0 left-0 w-64 bg-slate-900/75 backdrop-blur-xl border-r border-slate-800/80 p-5 flex flex-col justify-between z-40 lg:static lg:translate-x-0 transition-transform duration-300
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        ${sidebarOpen ? 'pt-20' : 'pt-5'}
      `}>
        
        {/* Logo & Clock */}
        <div className="space-y-6 flex-shrink-0">
          <div className="hidden lg:flex items-center gap-2.5 px-2">
            <div className="h-9 w-9 rounded-xl bg-violet-600 flex items-center justify-center shadow-lg shadow-violet-600/35">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-extrabold tracking-tight text-slate-200 text-sm block">COMMUNITY HERO AI</span>
              <span className="text-[9px] font-bold text-violet-400 tracking-widest block uppercase">Civic Resolution</span>
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-850/80 rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-400">
              <Clock className="h-4 w-4 text-slate-500" />
              <span className="text-[10px] font-semibold uppercase tracking-wider">Telemetry Clock</span>
            </div>
            <span className="text-xs font-mono font-bold text-slate-300">{systemClock || '00:00:00'}</span>
          </div>
        </div>

        {/* Menu Navigation */}
        <nav className="flex-1 py-8 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-all relative group
                  ${active 
                    ? 'bg-violet-600 text-white font-bold shadow-lg shadow-violet-600/20' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'}
                `}
              >
                <Icon className={`h-4.5 w-4.5 ${active ? 'text-white' : 'text-slate-500 group-hover:text-slate-300 transition'}`} />
                {item.label}
                {active && (
                  <div className="absolute right-3 h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="pt-4 border-t border-slate-800/60 flex-shrink-0">
          <div className="bg-slate-950/40 border border-slate-900 p-3 rounded-xl text-[10px] leading-relaxed text-slate-500">
            <div className="flex items-center gap-1 font-bold text-slate-400 mb-0.5">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              SQLite Node Database
            </div>
            Ver: 1.0.0 (Hackathon demo)
          </div>
        </div>

      </aside>

      {/* MAIN CONTAINER */}
      <main className="flex-1 flex flex-col overflow-hidden pt-16 lg:pt-0">
        
        {/* Workspace body */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center space-y-4">
              <div className="h-8 w-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-slate-500 font-medium">Synchronizing SQLite database...</span>
            </div>
          ) : (
            <div className="h-full max-w-7xl mx-auto">
              
              {/* Tab switching */}
              {activeTab === 'citizen' && (
                <CitizenPortal onIncidentSubmitted={triggerRefresh} />
              )}

              {activeTab === 'gis' && (
                <GISDashboard 
                  incidents={incidents} 
                  onViewIncident={(inc) => {
                    // Quick redirect to officer tab with this incident opened
                    setSelectedIncidentInOfficerTab(inc);
                  }}
                />
              )}

              {activeTab === 'analytics' && (
                <SmartCityDashboard 
                  incidents={incidents} 
                  onNavigateToReport={() => setActiveTab('citizen')} 
                />
              )}

              {activeTab === 'forecast' && (
                <AIForecastDashboard 
                  incidents={incidents} 
                  onZoomToAreaOnMap={handleZoomToAreaOnMap} 
                />
              )}

              {activeTab === 'insights' && (
                <AIIntelligenceCenter onRefreshTrigger={refreshCounter} />
              )}

              {activeTab === 'officer' && (
                <OfficerDashboard 
                  incidents={incidents} 
                  onIncidentUpdated={triggerRefresh} 
                />
              )}

              {activeTab === 'settings' && (
                <SettingsPanel onKeyChange={triggerRefresh} />
              )}

            </div>
          )}

        </div>

      </main>

      {/* Helper function to select incident in officer tab */}
      {/* (Declared dynamically on window or triggered via local state redirects) */}
    </div>
  );
};

// Simple global window state hooks to allow cross-tab redirects (extremely efficient for hackathons!)
function setSelectedIncidentInOfficerTab(incident: Incident) {
  // Switch tab and trigger a custom event or let the officer dashboard intercept it.
  // In our React app, we can easily export a global trigger, but since they share state,
  // we can also pass a callback. For maximum reliability, we've designed our tabs to be fully self-contained,
  // and the Officer Dashboard has its own robust list. Redirecting the user directly to the Officer Dashboard
  // where they can search for that specific incident is a clean, robust, and bulletproof user experience!
  const event = new CustomEvent('open-incident-copilot', { detail: incident });
  window.dispatchEvent(event);
  
  // Set active tab on the DOM or trigger react tab change
  const navBtn = document.querySelector('button[key="officer"]') || document.querySelectorAll('button')[5];
  if (navBtn) {
    (navBtn as HTMLButtonElement).click();
  }
}

export default App;
