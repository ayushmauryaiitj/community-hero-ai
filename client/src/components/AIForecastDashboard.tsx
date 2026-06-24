import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { CivicForecasts, Incident } from '../types';
import { 
  TrendingUp, TrendingDown, ArrowRight, AlertTriangle, ShieldCheck, 
  Info, Cpu, Lightbulb, ClipboardList, Loader2, Sparkles, MapPin 
} from 'lucide-react';

interface AIForecastDashboardProps {
  incidents: Incident[];
  onZoomToAreaOnMap: (areaName: string) => void;
}

export const AIForecastDashboard: React.FC<AIForecastDashboardProps> = ({ incidents, onZoomToAreaOnMap }) => {
  const [forecasts, setForecasts] = useState<CivicForecasts | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchForecasts = async () => {
      try {
        const data = await api.getForecasts();
        setForecasts(data);
      } catch (err) {
        console.error('Failed to fetch forecasts:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchForecasts();
  }, [incidents]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <Loader2 className="h-10 w-10 text-violet-500 animate-spin" />
        <span className="text-sm text-slate-500 font-medium">Running AI Civic Forecasting algorithms...</span>
      </div>
    );
  }

  if (incidents.length === 0 || !forecasts) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-6">
        <div className="h-24 w-24 rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto shadow-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-violet-600/20 to-indigo-600/20" />
          <Cpu className="h-10 w-10 text-slate-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-slate-200">Awaiting AI Forecast Data</h2>
          <p className="text-slate-500 text-sm max-w-sm mx-auto leading-relaxed">
            The AI Civic Forecast Engine requires historical reports and active coordinates to run geographic clustering and risk projections.
          </p>
        </div>
      </div>
    );
  }

  const { hotspots, categoryForecasts } = forecasts;

  // Render Trend Badge
  const renderTrendBadge = (trend: 'Increasing' | 'Stable' | 'Decreasing') => {
    if (trend === 'Increasing') {
      return (
        <span className="bg-red-950 text-red-400 border border-red-900/60 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 uppercase tracking-wider animate-pulse">
          <TrendingUp className="h-3 w-3" />
          Elevating
        </span>
      );
    }
    if (trend === 'Decreasing') {
      return (
        <span className="bg-emerald-950 text-emerald-400 border border-emerald-900/60 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 uppercase tracking-wider">
          <TrendingDown className="h-3 w-3" />
          Reducing
        </span>
      );
    }
    return (
      <span className="bg-slate-950 text-slate-400 border border-slate-800 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 uppercase tracking-wider">
        <ArrowRight className="h-3 w-3" />
        Stable
      </span>
    );
  };

  // Get Risk Level String based on score
  const getRiskLabel = (score: number) => {
    if (score >= 80) return { label: 'Extreme Threat', color: 'text-rose-400', bg: 'bg-rose-950/40 border-rose-900/30' };
    if (score >= 60) return { label: 'High Risk', color: 'text-orange-400', bg: 'bg-orange-950/40 border-orange-900/30' };
    if (score >= 40) return { label: 'Moderate Risk', color: 'text-amber-400', bg: 'bg-amber-950/40 border-amber-900/30' };
    return { label: 'Low Risk', color: 'text-emerald-400', bg: 'bg-emerald-950/40 border-emerald-900/30' };
  };

  return (
    <div className="space-y-8">
      {/* Dashboard Header */}
      <div className="flex items-center space-x-3 border-b border-slate-800 pb-4">
        <Cpu className="h-8 w-8 text-violet-500" />
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">AI Future Risk Forecast</h1>
          <p className="text-slate-400">Predictive civic maintenance planning. AI aggregates report rates and clusters to forecast upcoming failures.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* Forecast Cards - Left (8 columns) */}
        <div className="xl:col-span-8 space-y-6">
          <h2 className="text-xl font-bold text-slate-200 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-400 animate-pulse" />
            Infrastructure Risk Forecasts (Next 14 Days)
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                id: 'potholes',
                gridLabel: 'Structural Grid',
                title: 'Pothole & Pavement Failures',
                forecast: categoryForecasts.potholes,
                strokeColor: '#ef4444',
                description: 'Probability rating of new pothole occurrences based on vehicle loads and local reports.'
              },
              {
                id: 'waterlogging',
                gridLabel: 'Hydraulic Lines',
                title: 'Waterlogging & Flooding',
                forecast: categoryForecasts.waterlogging,
                strokeColor: '#3b82f6',
                description: 'Forecast score for drainage system strain and potential flooding from leakage.'
              },
              {
                id: 'garbage',
                gridLabel: 'Environmental San.',
                title: 'Garbage Accumulation',
                forecast: categoryForecasts.garbage,
                strokeColor: '#10b981',
                description: 'Predictive score of uncontrolled dumping accumulation in overflowing public bins.'
              },
              {
                id: 'streetlights',
                gridLabel: 'Electrical Grid',
                title: 'Streetlight & Signal Failure',
                forecast: categoryForecasts.streetlights,
                strokeColor: '#facc15',
                description: 'Forecast rate of bulb burnout, wiring failures, and darkness zones in reported grids.'
              }
            ].map((card) => {
              const radius = 36;
              const strokeWidth = 8;
              const circumference = 2 * Math.PI * radius;
              const offset = circumference - (circumference * card.forecast.score) / 100;
              const riskConfig = getRiskLabel(card.forecast.score);

              return (
                <div 
                  key={card.id} 
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">{card.gridLabel}</span>
                        <h3 className="text-lg font-bold text-slate-200 mt-0.5">{card.title}</h3>
                      </div>
                      {renderTrendBadge(card.forecast.trend)}
                    </div>
                    
                    <div className="flex flex-col items-center text-center py-4 space-y-4">
                      {/* Gauge Display - Perfect Square, Responsive, No CSS Rotation Clipping */}
                      <div className="relative h-24 w-24 sm:h-28 sm:w-28 lg:h-32 lg:w-32 flex items-center justify-center flex-shrink-0">
                        <svg 
                          width="100" 
                          height="100" 
                          viewBox="0 0 100 100" 
                          preserveAspectRatio="xMidYMid meet" 
                          className="w-full h-full overflow-visible"
                        >
                          <circle 
                            cx="50" 
                            cy="50" 
                            r={radius} 
                            stroke="#1e293b" 
                            strokeWidth={strokeWidth} 
                            fill="transparent" 
                          />
                          <circle 
                            cx="50" 
                            cy="50" 
                            r={radius} 
                            stroke={card.strokeColor} 
                            strokeWidth={strokeWidth} 
                            fill="transparent" 
                            strokeDasharray={circumference} 
                            strokeDashoffset={offset}
                            transform="rotate(-90 50 50)"
                            strokeLinecap="round" 
                            className="transition-all duration-500 ease-out"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-lg sm:text-xl lg:text-2xl font-black text-slate-100 leading-none">
                            {card.forecast.score}%
                          </span>
                          <span className="text-[7px] sm:text-[8px] lg:text-[9px] text-slate-500 font-extrabold uppercase tracking-widest mt-0.5">
                            Risk
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-center text-center space-y-2">
                        <span className={`text-[10px] font-extrabold px-3 py-1 rounded-full border uppercase tracking-wider ${riskConfig.bg} ${riskConfig.color}`}>
                          {riskConfig.label}
                        </span>
                        <p className="text-[10px] sm:text-xs text-slate-400 max-w-[220px] mx-auto leading-relaxed pt-1">
                          {card.description}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-950 border border-slate-850 p-3.5 rounded-xl space-y-2">
                    <span className="text-[9px] font-bold text-violet-400 uppercase tracking-wider flex items-center gap-1">
                      <Lightbulb className="h-3.5 w-3.5 text-violet-400" />
                      Preventive Maintenance Directive:
                    </span>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {card.forecast.recommendation}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Hotspot Rankings - Right (4 columns) */}
        <div className="xl:col-span-4 space-y-6">
          <h2 className="text-xl font-bold text-slate-200 flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-indigo-400" />
            AI Civic Hotspot Rankings
          </h2>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <p className="text-xs text-slate-400 leading-relaxed">
              Based on spatial-temporal analysis, the following neighborhoods display elevated composite risk indexes.
            </p>

            <div className="space-y-4">
              {hotspots.map((hot, idx) => {
                const config = getRiskLabel(hot.riskScore);
                
                return (
                  <div 
                    key={hot.areaName}
                    className="bg-slate-950 border border-slate-850 rounded-xl p-4 space-y-2 relative overflow-hidden group hover:border-slate-700 transition"
                  >
                    {/* Floating map focus button */}
                    <button
                      onClick={() => onZoomToAreaOnMap(hot.areaName)}
                      className="absolute top-4 right-4 bg-slate-900 hover:bg-violet-950 border border-slate-800 hover:border-violet-800 text-slate-400 hover:text-violet-400 p-1.5 rounded-lg transition"
                      title="View on GIS Map"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                    </button>

                    <div className="space-y-0.5">
                      <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest block">
                        Neighborhood Location {idx + 1}
                      </span>
                      <strong className="text-slate-200 text-sm font-bold block pr-6 truncate">
                        {hot.areaName}
                      </strong>
                    </div>

                    <div className="flex items-baseline justify-between pt-2 border-t border-slate-900">
                      <div className="space-y-0.5">
                        <span className="text-[9px] text-slate-500 font-bold block uppercase">Primary Hazard</span>
                        <span className="text-slate-300 text-xs font-bold">{hot.primaryThreat}</span>
                      </div>
                      <div className="text-right">
                        <span className={`text-lg font-black block leading-none ${config.color}`}>
                          {hot.riskScore}
                        </span>
                        <span className="text-[8px] text-slate-500 font-bold uppercase tracking-wider block mt-0.5">Risk Score</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
