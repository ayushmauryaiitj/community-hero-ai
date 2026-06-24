import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { exportService } from '../services/exportService';
import { SmartCityInsights, CivicForecasts } from '../types';
import { 
  Cpu, Award, ShieldAlert, FileOutput, Loader2, 
  Info, TrendingUp, AlertTriangle, Hammer, RefreshCw 
} from 'lucide-react';

interface AIIntelligenceCenterProps {
  onRefreshTrigger: number;
}

export const AIIntelligenceCenter: React.FC<AIIntelligenceCenterProps> = ({ onRefreshTrigger }) => {
  const [insights, setInsights] = useState<SmartCityInsights | null>(null);
  const [forecasts, setForecasts] = useState<CivicForecasts | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const fetchIntelligence = async () => {
    setLoading(true);
    try {
      const [insightsData, forecastsData] = await Promise.all([
        api.getSmartCityInsights(),
        api.getForecasts()
      ]);
      setInsights(insightsData);
      setForecasts(forecastsData);
    } catch (err) {
      console.error('Failed to retrieve smart city insights:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIntelligence();
  }, [onRefreshTrigger]);

  const handleExportReport = () => {
    if (!insights || !forecasts) return;
    setExporting(true);
    try {
      exportService.exportSmartCityReport(insights, forecasts);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <Loader2 className="h-10 w-10 text-violet-500 animate-spin" />
        <span className="text-sm text-slate-500 font-medium">Synthesizing macro infrastructure intelligence...</span>
      </div>
    );
  }

  if (!insights || insights.highRiskAreas.length === 0) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-6">
        <div className="h-24 w-24 rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto shadow-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-violet-600/20 to-indigo-600/20" />
          <Cpu className="h-10 w-10 text-slate-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-slate-200">AI Intelligence Center Offline</h2>
          <p className="text-slate-500 text-sm max-w-sm mx-auto leading-relaxed">
            The Smart City Insights Agent requires active incident database logs to run macro trend synthesis and generate preventive maintenance briefings.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-800 pb-4 gap-4">
        <div className="flex items-center space-x-3">
          <Cpu className="h-8 w-8 text-violet-500" />
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">AI Intelligence Center</h1>
            <p className="text-slate-400">Smart City Insights Agent. Neural synthesis of urban hazards, systemic bottlenecks, and preventative checklists.</p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={fetchIntelligence}
            className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 p-2.5 rounded-xl transition flex items-center gap-1.5 text-xs font-bold shadow-md"
            title="Recalculate Insights"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          
          <button
            onClick={handleExportReport}
            disabled={exporting}
            className="bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white px-5 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-lg shadow-violet-600/20"
          >
            <FileOutput className="h-4 w-4" />
            {exporting ? 'Generating PDF...' : 'Export Smart City Report'}
          </button>
        </div>
      </div>

      {/* Narrative Infrastructure Trends */}
      <div className="bg-violet-950/10 border border-violet-900/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 h-32 w-32 bg-violet-500/5 rounded-full blur-3xl -z-10" />
        <h3 className="text-sm font-bold text-violet-400 uppercase tracking-wider flex items-center gap-1.5 mb-3">
          <TrendingUp className="h-4 w-4 text-violet-400" />
          AI Neural Infrastructure Risk Trend Summary
        </h3>
        <p className="text-slate-300 text-sm leading-relaxed max-w-4xl">
          {insights.infrastructureTrends}
        </p>
      </div>

      {/* Insights Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Side: Hotspots & Recurring Issues (6 columns) */}
        <div className="lg:col-span-6 space-y-6">
          {/* Hotspots */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400" />
              High-Risk Hotspot Clusters
            </h3>
            
            <div className="space-y-3.5">
              {insights.highRiskAreas.map((area, idx) => (
                <div key={idx} className="bg-slate-950 border border-slate-850 p-3.5 rounded-xl flex justify-between items-center">
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Zone {idx + 1}</span>
                    <strong className="text-slate-200 text-xs font-semibold">{area.areaName}</strong>
                    <span className="text-[10px] text-slate-400 block">Threat: {area.primaryThreat}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-red-400 block">{area.riskScore}/100</span>
                    <span className="text-[9px] text-slate-500 font-medium block">{area.activeIssuesCount} Active Issues</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recurring Issues */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-orange-400" />
              Recurring Civic Incidents
            </h3>
            
            <div className="space-y-3.5">
              {insights.recurringIssues.map((issue, idx) => (
                <div key={idx} className="bg-slate-950 border border-slate-850 p-3.5 rounded-xl flex justify-between items-center">
                  <div className="space-y-0.5">
                    <strong className="text-slate-200 text-xs font-semibold block">{issue.category}</strong>
                    <span className="text-[10px] text-slate-500 block">Persistent city-wide categories</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-300 block">{issue.totalReports} Total Reports</span>
                    <span className="text-[9px] text-slate-500 block">{issue.activeReports} Active Backlog</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Bottlenecks & Recommendations (6 columns) */}
        <div className="lg:col-span-6 space-y-6">
          {/* Department Bottlenecks */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-indigo-400" />
              Department Backlog Bottlenecks
            </h3>
            
            <div className="space-y-3.5">
              {insights.departmentBottlenecks.map((dept, idx) => (
                <div key={idx} className="bg-slate-950 border border-slate-850 p-3.5 rounded-xl flex justify-between items-center">
                  <div className="space-y-0.5">
                    <strong className="text-slate-200 text-xs font-semibold block">{dept.department}</strong>
                    <span className="text-[10px] text-slate-500 block">Assigned workload strain index</span>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-200 block">{dept.pendingCount} pending</span>
                      <span className="text-[9px] text-slate-500 block">Active dispatches</span>
                    </div>
                    <span className={`text-[9px] font-bold border px-2 py-0.5 rounded-full ${
                      dept.severityLevel === 'High' ? 'bg-red-950 text-red-400 border-red-900' :
                      dept.severityLevel === 'Moderate' ? 'bg-orange-950 text-orange-400 border-orange-900' :
                      'bg-emerald-950 text-emerald-400 border-emerald-900'
                    }`}>{dept.severityLevel}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Preventive Maintenance Recommendations */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 flex-1">
            <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center gap-2">
              <Hammer className="h-4 w-4 text-emerald-400" />
              Preventive Maintenance Directives
            </h3>
            
            <div className="space-y-3">
              {insights.preventiveMaintenance && insights.preventiveMaintenance.length > 0 ? (
                insights.preventiveMaintenance.map((prev, idx) => (
                  <div key={idx} className="border-l-2 border-violet-500 bg-slate-950/50 p-3.5 rounded-r-xl space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider">{prev.category} Risk</span>
                      <span className="text-[10px] font-extrabold text-slate-500 font-mono">P-SCORE: {prev.riskScore}%</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {prev.recommendation}
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-slate-500 text-xs flex flex-col items-center gap-2">
                  <Info className="h-5 w-5 text-slate-600" />
                  All category risk profiles are stable.<br />No preventive maintenance directives issued.
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
