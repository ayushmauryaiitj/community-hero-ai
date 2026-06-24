import React from 'react';
import { Incident } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend
} from 'recharts';
import { 
  Activity, AlertTriangle, ShieldCheck, ClipboardList, TrendingUp, 
  TrendingDown, ArrowRight, Sparkles, Layers, Info, CheckCircle2, 
  ChevronRight, Calendar, Clock
} from 'lucide-react';

interface SmartCityDashboardProps {
  incidents: Incident[];
  onNavigateToReport: () => void;
}

export const SmartCityDashboard: React.FC<SmartCityDashboardProps> = ({ incidents, onNavigateToReport }) => {
  const total = incidents.length;
  
  // Return empty state if no incidents reported yet
  if (total === 0) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-6">
        <div className="h-24 w-24 rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto shadow-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-violet-600/20 to-indigo-600/20" />
          <ClipboardList className="h-10 w-10 text-slate-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-slate-200">Database Empty</h2>
          <p className="text-slate-500 text-sm max-w-sm mx-auto leading-relaxed">
            No community issues have been reported yet. All dashboards and analytical forecasting charts will activate once a citizen files a report.
          </p>
        </div>
        <button
          onClick={onNavigateToReport}
          className="bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white font-bold px-6 py-3 rounded-xl text-xs transition shadow-lg shadow-violet-600/20 inline-flex items-center gap-1.5"
        >
          File First Citizen Report
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  // =========================================================================
  // 1-4. METRIC CALCULATIONS
  // =========================================================================
  const active = incidents.filter(i => i.status !== 'Resolved').length;
  const resolved = incidents.filter(i => i.status === 'Resolved').length;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  // =========================================================================
  // 5. SEVERITY DISTRIBUTION DATA (All Incidents)
  // =========================================================================
  const severityCounts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  incidents.forEach(inc => {
    if (severityCounts[inc.severity] !== undefined) {
      severityCounts[inc.severity]++;
    } else {
      severityCounts[inc.severity] = (severityCounts[inc.severity] || 0) + 1;
    }
  });
  const severityData = [
    { name: 'Critical', value: severityCounts.Critical || 0, color: '#ef4444' },
    { name: 'High', value: severityCounts.High || 0, color: '#f97316' },
    { name: 'Medium', value: severityCounts.Medium || 0, color: '#eab308' },
    { name: 'Low', value: severityCounts.Low || 0, color: '#6366f1' }
  ].filter(s => s.value > 0); // Only display severities that actually exist

  // =========================================================================
  // 6. CATEGORY DISTRIBUTION DATA
  // =========================================================================
  const categoryCounts: { [key: string]: number } = {};
  incidents.forEach(inc => {
    categoryCounts[inc.category] = (categoryCounts[inc.category] || 0) + 1;
  });
  const categoryData = Object.keys(categoryCounts).map(cat => ({
    name: cat,
    count: categoryCounts[cat]
  })).sort((a, b) => b.count - a.count);

  // =========================================================================
  // 7. DEPARTMENT WORKLOAD DATA
  // =========================================================================
  const deptCounts: { [key: string]: { active: number; resolved: number } } = {};
  incidents.forEach(inc => {
    const dept = inc.department || 'General Municipal Division';
    if (!deptCounts[dept]) {
      deptCounts[dept] = { active: 0, resolved: 0 };
    }
    if (inc.status === 'Resolved') {
      deptCounts[dept].resolved++;
    } else {
      deptCounts[dept].active++;
    }
  });
  const departmentData = Object.keys(deptCounts).map(dept => ({
    name: dept.replace(/(Department|Division|Board|Authority)/g, '').trim(), // Shorten names for clean chart axis
    active: deptCounts[dept].active,
    resolved: deptCounts[dept].resolved
  }));

  // =========================================================================
  // 8. INCIDENT GROWTH RATE CALCULATIONS (This Week vs. Last Week)
  // =========================================================================
  const now = new Date().getTime();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const sevenDaysMs = 7 * oneDayMs;
  const fourteenDaysMs = 14 * oneDayMs;

  const reportsThisWeek = incidents.filter(inc => {
    const incTime = new Date(inc.timestamp).getTime();
    return now - incTime <= sevenDaysMs;
  }).length;

  const reportsLastWeek = incidents.filter(inc => {
    const incTime = new Date(inc.timestamp).getTime();
    const age = now - incTime;
    return age > sevenDaysMs && age <= fourteenDaysMs;
  }).length;

  const growthRate = reportsLastWeek > 0 
    ? Math.round(((reportsThisWeek - reportsLastWeek) / reportsLastWeek) * 100) 
    : (reportsThisWeek > 0 ? reportsThisWeek * 100 : 0);

  // =========================================================================
  // 9. DAILY REPORT TRENDS (Last 7 Days)
  // =========================================================================
  const dailyTrends = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
    const dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    
    const count = incidents.filter(inc => {
      const incDate = new Date(inc.timestamp);
      return incDate.getFullYear() === d.getFullYear() &&
             incDate.getMonth() === d.getMonth() &&
             incDate.getDate() === d.getDate();
    }).length;
    
    dailyTrends.push({
      date: dateStr,
      'Reports': count
    });
  }

  // =========================================================================
  // 10. WEEKLY TRENDS (Last 4 Weeks)
  // =========================================================================
  const weeklyTrends = [];
  for (let i = 3; i >= 0; i--) {
    const start = new Date(today.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
    const end = new Date(today.getTime() - i * 7 * 24 * 60 * 60 * 1000);
    
    let label = '';
    if (i === 0) {
      label = 'This Week';
    } else if (i === 1) {
      label = 'Last Week';
    } else {
      label = `${i} Wks Ago`;
    }
    
    const count = incidents.filter(inc => {
      const incTime = new Date(inc.timestamp).getTime();
      return incTime >= start.getTime() && incTime < end.getTime();
    }).length;
    
    weeklyTrends.push({
      week: label,
      'Reports': count
    });
  }

  // =========================================================================
  // CHART TOOLTIP AND STYLING UTILITIES
  // =========================================================================
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-950/95 border border-slate-850 p-3 rounded-xl text-xs space-y-1 shadow-2xl">
          <p className="font-bold text-slate-200">{label}</p>
          {payload.map((item: any, idx: number) => (
            <p key={idx} style={{ color: item.color || item.fill }}>
              {item.name}: <span className="font-extrabold text-slate-100">{item.value}</span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-8">
      {/* Dashboard Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-850 pb-4 gap-4">
        <div className="flex items-center space-x-3">
          <Activity className="h-8 w-8 text-violet-500" />
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Smart City Command Center</h1>
            <p className="text-slate-400">Real-time telemetry, incident distributions, department strain, and resolution analytics.</p>
          </div>
        </div>
        
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-xs flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-400 animate-pulse" />
          <span className="font-bold text-slate-200">System Telemetry Live</span>
        </div>
      </div>

      {/* 1-5. METRIC CARD GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        
        {/* Total Reports */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[110px]">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Reports</span>
            <ClipboardList className="h-5 w-5 text-slate-400" />
          </div>
          <div>
            <span className="text-3xl font-black text-slate-200 block">{total}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Cumulative database records</span>
          </div>
        </div>

        {/* Active Incidents */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[110px]">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Incidents</span>
            <AlertTriangle className="h-5 w-5 text-amber-500" />
          </div>
          <div>
            <span className="text-3xl font-black text-slate-200 block">{active}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Undergoing repair / investigation</span>
          </div>
        </div>

        {/* Resolved Incidents */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[110px]">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Resolved Incidents</span>
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
          </div>
          <div>
            <span className="text-3xl font-black text-slate-200 block">{resolved}</span>
            <span className="text-[10px] text-slate-500 mt-1 block">Municipal crew completions</span>
          </div>
        </div>

        {/* Resolution Rate */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[110px]">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Resolution Rate</span>
            <CheckCircle2 className="h-5 w-5 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-slate-200">{resolutionRate}%</span>
              <div className="h-2 w-16 bg-slate-950 rounded-full overflow-hidden border border-slate-850">
                <div className="bg-gradient-to-r from-violet-600 to-indigo-500 h-full" style={{ width: `${resolutionRate}%` }} />
              </div>
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block">Success index rating</span>
          </div>
        </div>

        {/* Incident Growth Rate */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[110px]">
          <div className="absolute top-0 right-0 w-24 h-24 rounded-full blur-2xl pointer-events-none -z-10" />
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Incident Growth</span>
            {growthRate > 0 ? (
              <TrendingUp className="h-5 w-5 text-rose-500 animate-pulse" />
            ) : growthRate < 0 ? (
              <TrendingDown className="h-5 w-5 text-emerald-500" />
            ) : (
              <ArrowRight className="h-5 w-5 text-slate-400" />
            )}
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className={`text-3xl font-black block ${
                growthRate > 0 ? 'text-rose-500' : growthRate < 0 ? 'text-emerald-500' : 'text-slate-200'
              }`}>
                {growthRate > 0 ? `+${growthRate}%` : `${growthRate}%`}
              </span>
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block">This week vs. last week</span>
          </div>
        </div>

      </div>

      {/* 9-10. TIME-SERIES TRENDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Daily Report Trends */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-slate-300 mb-4 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-violet-400" />
            Daily Report Trends (Last 7 Days)
          </h3>
          
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyTrends} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="dailyBarGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.2}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Reports" fill="url(#dailyBarGradient)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weekly Trends */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-slate-300 mb-4 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-indigo-400" />
            Weekly Trends (Last 4 Weeks)
          </h3>
          
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyTrends} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="weeklyAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="week" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="Reports" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#weeklyAreaGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* 5-7. DISTRIBUTIONS & WORKLOAD STRAIN */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Severity Distribution */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-slate-300 mb-4 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            Severity Distribution
          </h3>
          
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4">
            {severityData.length > 0 ? (
              <>
                <div className="w-40 h-40 flex-shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={severityData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={75}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {severityData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 w-full max-w-[240px]">
                  {severityData.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[11px]">
                      <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="text-slate-400 font-medium truncate">{s.name}:</span>
                      <span className="font-bold text-slate-200">{s.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-slate-500 text-xs flex flex-col items-center gap-2 text-center">
                <Info className="h-5 w-5 text-slate-600" />
                No hazards backlog.<br />Excellent work, city teams.
              </div>
            )}
          </div>
        </div>

        {/* Category Distribution */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-slate-300 mb-4 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-violet-400" />
            Category Distribution
          </h3>

          <div className="flex-1 min-h-0">
            {categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical" margin={{ top: 0, right: 15, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" fontSize={10} tickLine={false} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={9} width={90} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[0, 4, 4, 0]}>
                    {categoryData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fillOpacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                No categorical data available.
              </div>
            )}
          </div>
        </div>

        {/* Department Workload */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-[350px]">
          <h3 className="text-sm font-bold text-slate-300 mb-4 uppercase tracking-wider flex items-center gap-1.5">
            <ClipboardList className="h-4 w-4 text-indigo-400" />
            Department Workload
          </h3>

          <div className="flex-1 min-h-0">
            {departmentData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentData} margin={{ top: 10, right: 15, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={9} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                  <Bar dataKey="active" name="Active Backlog" fill="#f97316" radius={[4, 4, 0, 0]} stackId="a" fillOpacity={0.8} />
                  <Bar dataKey="resolved" name="Resolved Tasks" fill="#10b981" radius={[4, 4, 0, 0]} stackId="a" fillOpacity={0.8} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                No department data available.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
