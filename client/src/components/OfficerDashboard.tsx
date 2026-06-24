import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { exportService } from '../services/exportService';
import { Incident } from '../types';
import { 
  ShieldAlert, Search, Filter, AlertTriangle, Eye, 
  Calendar, CheckCircle, Clock, DollarSign, Hammer, 
  UserCheck, ClipboardList, FileOutput, X, Send, ChevronRight, Info, Sparkles, Camera 
} from 'lucide-react';

interface OfficerDashboardProps {
  incidents: Incident[];
  onIncidentUpdated: () => void;
}

export const OfficerDashboard: React.FC<OfficerDashboardProps> = ({ incidents, onIncidentUpdated }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterSeverity, setFilterSeverity] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  
  // Drawer/Copilot state
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [officerNote, setOfficerNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Listen to cross-tab open events
  useEffect(() => {
    const handleOpenIncident = (e: Event) => {
      const customEvent = e as CustomEvent<Incident>;
      if (customEvent.detail) {
        setSelectedIncident(customEvent.detail);
      }
    };

    window.addEventListener('open-incident-copilot', handleOpenIncident);
    return () => window.removeEventListener('open-incident-copilot', handleOpenIncident);
  }, []);

  // Aggregations & Metrics
  const criticalCount = incidents.filter(i => i.severity === 'Critical' && i.status !== 'Resolved').length;
  const pendingCount = incidents.filter(i => i.status === 'Pending').length;
  const resolvedCount = incidents.filter(i => i.status === 'Resolved').length;
  
  // Calculate Estimated Repair Costs dynamically from real AI budgets, falling back to cost categories
  const costMap = { 'Low': 250, 'Medium': 1200, 'High': 4500, 'Capital Intensive': 18000 };
  const totalCost = incidents.reduce((sum, inc) => {
    if (inc.status === 'Resolved') return sum; // don't count resolved in pending cost
    
    // Attempt to parse AI estimated budget dynamically (e.g. "$1,500" -> 1500)
    const budgetStr = inc.copilotDetails?.estimatedBudget;
    if (budgetStr) {
      const num = parseInt(budgetStr.replace(/[^0-9]/g, ''), 10);
      if (!isNaN(num) && num > 0) return sum + num;
    }
    
    const costCat = inc.copilotDetails?.costCategory || 'Medium';
    return sum + (costMap[costCat] || 1200);
  }, 0);

  // Average resolution estimate text (e.g. 3.2 days or count of urgent)
  const activeCount = incidents.filter(i => i.status !== 'Resolved').length;

  // Filter list
  const filteredIncidents = incidents.filter(inc => {
    const text = (inc.description + inc.address + inc.id + inc.category).toLowerCase();
    const searchMatch = text.includes(searchQuery.toLowerCase());
    const catMatch = filterCategory === 'All' || inc.category === filterCategory;
    const sevMatch = filterSeverity === 'All' || inc.severity === filterSeverity;
    const statMatch = filterStatus === 'All' || inc.status === filterStatus;
    
    return searchMatch && catMatch && sevMatch && statMatch;
  });

  // Handle status update
  const handleStatusUpdate = async (status: Incident['status']) => {
    if (!selectedIncident) return;
    
    setUpdatingStatus(true);
    try {
      const updated = await api.updateIncident(selectedIncident.id, { 
        status,
        description: selectedIncident.description // SQLite requires sending standard updates
      });
      
      setSelectedIncident(updated);
      onIncidentUpdated();
    } catch (err) {
      console.error('Failed to update status:', err);
      alert('Failed to update incident status in SQLite.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Handle saving notes
  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncident || !officerNote.trim()) return;

    try {
      // Append note to citizen summary or store in description (for demo simplicity, we append to description)
      const updatedDescription = `${selectedIncident.description}\n\n[OFFICER NOTE - ${new Date().toLocaleDateString()}]: ${officerNote}`;
      const updated = await api.updateIncident(selectedIncident.id, { description: updatedDescription });
      
      setSelectedIncident(updated);
      setOfficerNote('');
      onIncidentUpdated();
    } catch (err) {
      console.error('Failed to append note:', err);
      alert('Failed to save officer note.');
    }
  };

  // Export dispatches as Authority Briefing PDF
  const handleExportDispatches = () => {
    exportService.exportAuthorityReport(incidents);
  };

  // Export single incident sheet
  const handleExportIncidentSheet = (inc: Incident) => {
    exportService.exportSingleIncident(inc);
  };

  const categories = [
    'All', 'Pothole', 'Road Damage', 'Garbage Dump', 'Illegal Waste Dumping', 
    'Water Leakage', 'Broken Streetlight', 'Open Manhole', 'Sewage Overflow', 
    'Flooding', 'Damaged Public Property', 'Traffic Signal Damage', 'Others'
  ];

  return (
    <div className="space-y-8 relative">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-800 pb-4 gap-4">
        <div className="flex items-center space-x-3">
          <ShieldAlert className="h-8 w-8 text-violet-500" />
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Officer Command Center</h1>
            <p className="text-slate-400">Municipal dispatcher terminal. Inspect AI action checklists, estimate budgets, and deploy repair teams.</p>
          </div>
        </div>

        <button
          onClick={handleExportDispatches}
          className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md"
        >
          <FileOutput className="h-4 w-4" />
          Export Dispatch Briefing
        </button>
      </div>

      {/* METRIC SUMMARY */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-slate-900 border border-slate-800 p-4.5 rounded-2xl flex items-center gap-4 shadow-xl">
          <div className="h-12 w-12 rounded-xl bg-red-950/45 border border-red-900/60 flex items-center justify-center text-red-400 flex-shrink-0">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <span className="text-2xl font-black text-slate-200 block">{criticalCount}</span>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Critical Dispatches</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4.5 rounded-2xl flex items-center gap-4 shadow-xl">
          <div className="h-12 w-12 rounded-xl bg-amber-950/40 border border-amber-900/50 flex items-center justify-center text-amber-400 flex-shrink-0">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <span className="text-2xl font-black text-slate-200 block">{pendingCount}</span>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Unassigned Reports</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4.5 rounded-2xl flex items-center gap-4 shadow-xl">
          <div className="h-12 w-12 rounded-xl bg-emerald-950/40 border border-emerald-900/50 flex items-center justify-center text-emerald-400 flex-shrink-0">
            <CheckCircle className="h-6 w-6" />
          </div>
          <div>
            <span className="text-2xl font-black text-slate-200 block">{resolvedCount}</span>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Resolved Repairs</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4.5 rounded-2xl flex items-center gap-4 shadow-xl">
          <div className="h-12 w-12 rounded-xl bg-violet-950/40 border border-violet-900/50 flex items-center justify-center text-violet-400 flex-shrink-0">
            <DollarSign className="h-6 w-6" />
          </div>
          <div>
            <span className="text-2xl font-black text-slate-200 block">${totalCost.toLocaleString()}</span>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Est. Budget Backlog</span>
          </div>
        </div>
      </div>

      {/* TABLE CONTROLS */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row gap-4 justify-between">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by incident ID, description keywords, neighborhood address..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-violet-500 transition"
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-2.5 text-xs">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-slate-300 focus:outline-none"
            >
              {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>

            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-slate-300 focus:outline-none"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical Only</option>
              <option value="High">High Only</option>
              <option value="Medium">Medium Only</option>
              <option value="Low">Low Only</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-slate-300 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Action Scheduled">Scheduled</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        </div>

        {/* INCIDENT TABLE */}
        <div className="overflow-x-auto min-h-[300px]">
          {filteredIncidents.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Incident ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Locality / Address</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {filteredIncidents.map(inc => (
                  <tr 
                    key={inc.id} 
                    className="hover:bg-slate-950/40 transition cursor-pointer"
                    onClick={() => setSelectedIncident(inc)}
                  >
                    <td className="py-4 px-4 font-mono font-bold text-slate-300">{inc.id}</td>
                    <td className="py-4 px-4 font-bold text-slate-200">{inc.category}</td>
                    <td className="py-4 px-4 max-w-[200px] truncate text-slate-400" title={inc.address}>
                      {inc.address}
                    </td>
                    <td className="py-4 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${
                        inc.severity === 'Critical' ? 'bg-red-950 text-red-400 border-red-900' :
                        inc.severity === 'High' ? 'bg-orange-950 text-orange-400 border-orange-900' :
                        inc.severity === 'Medium' ? 'bg-yellow-950 text-yellow-400 border-yellow-900' :
                        'bg-emerald-950 text-emerald-400 border-emerald-900'
                      }`}>{inc.severity}</span>
                    </td>
                    <td className="py-4 px-4 font-bold text-slate-300">{inc.priorityScore}/100</td>
                    <td className="py-4 px-4 text-slate-400 max-w-[150px] truncate">{inc.department}</td>
                    <td className="py-4 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full font-extrabold text-[9px] uppercase ${
                        inc.status === 'Resolved' ? 'bg-emerald-950 text-emerald-400' :
                        inc.status === 'Under Investigation' ? 'bg-sky-950 text-sky-400' :
                        inc.status === 'Action Scheduled' ? 'bg-violet-950 text-violet-400' :
                        'bg-red-950 text-red-400'
                      }`}>{inc.status}</span>
                    </td>
                    <td className="py-4 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedIncident(inc)}
                          className="bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-400 p-1.5 rounded-lg transition"
                          title="Open AI Copilot Drawer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleExportIncidentSheet(inc)}
                          className="bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-400 p-1.5 rounded-lg transition"
                          title="Export Incident Sheet"
                        >
                          <FileOutput className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="text-center py-12 text-slate-500 flex flex-col items-center gap-2">
              <Info className="h-5 w-5 text-slate-600" />
              No incidents match the selected search or filters.
            </div>
          )}
        </div>
      </div>

      {/* =======================================================================
          AI AUTHORITY COPILOT DRAWER (Sliding Panel Overlay)
          ======================================================================= */}
      {selectedIncident && (
        <div className="fixed inset-y-0 right-0 w-full sm:max-w-xl bg-slate-900 border-l border-slate-800 shadow-2xl z-50 flex flex-col justify-between animate-slideIn h-screen overflow-hidden">
          {/* Drawer Header */}
          <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950">
            <div className="flex items-center gap-2">
              <span className="text-[10px] bg-violet-950 text-violet-300 border border-violet-900 px-2 py-0.5 rounded font-mono font-bold">
                {selectedIncident.id}
              </span>
              <h3 className="text-sm font-bold text-slate-200">AI Authority Copilot Panel</h3>
              {selectedIncident.isRealGemini ? (
                <span className="bg-violet-950/40 text-violet-300 border border-violet-800/50 px-2.5 py-0.5 rounded-lg text-[9px] font-bold flex items-center gap-1 ml-2">
                  <Sparkles className="h-3.5 w-3.5 text-violet-400 animate-pulse" />
                  Powered by Gemini AI
                </span>
              ) : (
                <span className="bg-slate-950 text-slate-400 border border-slate-850 px-2.5 py-0.5 rounded-lg text-[9px] font-bold ml-2">
                  AI Simulation Mode
                </span>
              )}
            </div>
            <button 
              onClick={() => { setSelectedIncident(null); setOfficerNote(''); }}
              className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            
            {/* Quick Status Update */}
            <div className="bg-slate-950 border border-slate-850 p-4 rounded-xl space-y-3">
              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">Update Dispatch Status</span>
              <div className="grid grid-cols-2 gap-2 text-[10px] font-bold">
                <button
                  disabled={updatingStatus}
                  onClick={() => handleStatusUpdate('Under Investigation')}
                  className={`py-2 rounded-lg transition border ${
                    selectedIncident.status === 'Under Investigation'
                      ? 'bg-sky-950 text-sky-400 border-sky-800'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Under Investigation
                </button>
                <button
                  disabled={updatingStatus}
                  onClick={() => handleStatusUpdate('Action Scheduled')}
                  className={`py-2 rounded-lg transition border ${
                    selectedIncident.status === 'Action Scheduled'
                      ? 'bg-violet-950 text-violet-400 border-violet-800'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Schedule Dispatch
                </button>
                <button
                  disabled={updatingStatus}
                  onClick={() => handleStatusUpdate('Pending')}
                  className={`py-2 rounded-lg transition border ${
                    selectedIncident.status === 'Pending'
                      ? 'bg-red-950/40 text-red-400 border-red-900'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Mark Pending
                </button>
                <button
                  disabled={updatingStatus}
                  onClick={() => handleStatusUpdate('Resolved')}
                  className={`py-2 rounded-lg transition border ${
                    selectedIncident.status === 'Resolved'
                      ? 'bg-emerald-950 text-emerald-400 border-emerald-900'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Resolve & Close
                </button>
              </div>
            </div>

            {/* Incident Details Summary */}
            <div className="space-y-2 text-xs leading-normal">
              <div className="flex justify-between items-start">
                <strong className="text-sm font-bold text-slate-200">{selectedIncident.category}</strong>
                <span className={`px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${
                  selectedIncident.severity === 'Critical' ? 'bg-red-950 text-red-400 border-red-900' :
                  selectedIncident.severity === 'High' ? 'bg-orange-950 text-orange-400 border-orange-900' :
                  'bg-yellow-950 text-yellow-400 border-yellow-900'
                }`}>{selectedIncident.severity} Severity</span>
              </div>
              
              {selectedIncident.imageUrl && (
                <img src={selectedIncident.imageUrl} alt="Incident" className="w-full h-40 object-cover rounded-xl border border-slate-800 my-2" />
              )}
              
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-850/40">
                <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block mb-1">Citizen Description</span>
                <p className="text-slate-300 font-medium whitespace-pre-line leading-relaxed">{selectedIncident.description}</p>
              </div>
              <p className="text-slate-400"><strong className="text-slate-300">Address:</strong> {selectedIncident.address}</p>
            </div>

            {/* AI Visual Verification */}
            {selectedIncident.imageAnalysis && (
              <div className="bg-slate-950 border border-slate-850 p-4 rounded-xl space-y-4">
                <h4 className="text-xs font-bold text-slate-200 flex items-center justify-between gap-1.5 uppercase tracking-wider border-b border-slate-900 pb-2">
                  <span className="flex items-center gap-1.5 text-indigo-400">
                    <Camera className="h-4 w-4" />
                    AI Visual Verification
                  </span>
                  <span className="text-[10px] font-mono font-extrabold text-indigo-400">
                    {selectedIncident.imageAnalysis.confidenceScore}% Confidence
                  </span>
                </h4>

                <div className="space-y-3.5 text-xs leading-relaxed">
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">Detected Visual Hazards</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedIncident.imageAnalysis.detectedHazards.map((hazard, i) => (
                        <span key={i} className="bg-indigo-950/45 text-indigo-300 border border-indigo-900/60 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider">
                          ⚠️ {hazard}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-1 border-t border-slate-900">
                    <p>
                      <strong className="text-slate-300 block mb-0.5">Visual Evidence Summary:</strong>
                      <span className="text-slate-400">{selectedIncident.imageAnalysis.imageSummary}</span>
                    </p>
                    <p>
                      <strong className="text-slate-300 block mb-0.5">Telemetry Comparison:</strong>
                      <span className="text-slate-400 italic">"{selectedIncident.imageAnalysis.descriptionComparison}"</span>
                    </p>
                    <p>
                      <strong className="text-slate-300 block mb-0.5">Visual Risk Assessment:</strong>
                      <span className="text-slate-400">{selectedIncident.imageAnalysis.riskAssessment}</span>
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* AI Dispatch Planning & Budget */}
            <div className="bg-slate-950 border border-slate-850 p-4 rounded-xl space-y-4">
              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5 uppercase tracking-wider border-b border-slate-900 pb-2 text-violet-400">
                <Hammer className="h-4 w-4 text-violet-400" />
                AI Dispatch Planning & Budget
              </h4>

              <div className="grid grid-cols-2 gap-3 text-xs border-b border-slate-900 pb-3">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Assigned Crew:</span>
                  <span className="text-slate-300 font-bold block mt-0.5">{selectedIncident.copilotDetails?.repairTeam || 'General Maintenance'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Estimated Budget:</span>
                  <span className="text-emerald-400 font-extrabold block mt-0.5">{selectedIncident.copilotDetails?.estimatedBudget || '$1,200'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Est. Completion Time:</span>
                  <span className="text-violet-400 font-bold block mt-0.5">{selectedIncident.copilotDetails?.estimatedCompletionTime || selectedIncident.copilotDetails?.resolutionEstimate || '3 Days'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Priority Index:</span>
                  <span className="text-slate-300 font-bold block mt-0.5">{selectedIncident.priorityScore}/100</span>
                </div>
              </div>

              {/* Resource Requirements */}
              {selectedIncident.copilotDetails?.resourceRequirements && selectedIncident.copilotDetails.resourceRequirements.length > 0 && (
                <div className="space-y-2 border-b border-slate-900 pb-3">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Resource Requirements:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedIncident.copilotDetails.resourceRequirements.map((res, i) => (
                      <span key={i} className="bg-slate-900 border border-slate-800 text-slate-300 px-2 py-0.5 rounded text-[10px] font-semibold">
                        📦 {res}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Repair Checklist */}
              {selectedIncident.copilotDetails?.repairChecklist && selectedIncident.copilotDetails.repairChecklist.length > 0 && (
                <div className="space-y-2.5">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Technical Repair Checklist:</span>
                  <div className="space-y-2">
                    {selectedIncident.copilotDetails.repairChecklist.map((step, idx) => (
                      <div key={idx} className="flex gap-2.5 text-xs leading-relaxed items-start">
                        <input 
                          type="checkbox" 
                          defaultChecked={selectedIncident.status === 'Resolved'} 
                          className="h-3.5 w-3.5 mt-0.5 rounded border-slate-800 bg-slate-950 text-violet-600 focus:ring-violet-600 focus:ring-offset-slate-900" 
                        />
                        <span className="text-slate-400">{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* AI Strategic Operations & Recommendations */}
            <div className="bg-slate-950 border border-slate-850 p-4 rounded-xl space-y-4">
              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5 uppercase tracking-wider border-b border-slate-900 pb-2 text-indigo-400">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                AI Tactical Operations & Strategy
              </h4>

              <div className="space-y-4 text-xs leading-relaxed">
                {selectedIncident.copilotDetails?.aiRecommendations && (
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1">AI Recommendation</span>
                    <p className="text-slate-300 bg-slate-900/40 p-2.5 rounded-lg border border-slate-800">{selectedIncident.copilotDetails.aiRecommendations}</p>
                  </div>
                )}

                {selectedIncident.copilotDetails?.repairStrategy && (
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1">Repair Strategy</span>
                    <p className="text-slate-300 bg-slate-900/40 p-2.5 rounded-lg border border-slate-800">{selectedIncident.copilotDetails.repairStrategy}</p>
                  </div>
                )}

                {selectedIncident.copilotDetails?.escalationSuggestions && (
                  <div>
                    <span className="text-[10px] text-rose-500/80 font-bold uppercase tracking-wider block mb-1">Escalation Suggestions</span>
                    <p className="text-rose-300 bg-rose-950/10 p-2.5 rounded-lg border border-rose-900/20">{selectedIncident.copilotDetails.escalationSuggestions}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Add Officer Notes */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Dispatcher Field Notes</h4>
              <form onSubmit={handleSaveNote} className="flex gap-2">
                <input
                  type="text"
                  value={officerNote}
                  onChange={(e) => setOfficerNote(e.target.value)}
                  placeholder="Enter dispatch notes, truck numbers, contractor updates..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-slate-800 hover:bg-violet-600 hover:text-white text-slate-300 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>

          </div>

          {/* Drawer Footer */}
          <div className="p-4 border-t border-slate-800 bg-slate-950 flex gap-2">
            <button
              onClick={() => handleExportIncidentSheet(selectedIncident)}
              className="flex-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 py-3.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow"
            >
              <FileOutput className="h-4 w-4" />
              Export PDF Dispatch Ticket
            </button>
            
            <button
              onClick={() => { setSelectedIncident(null); setOfficerNote(''); }}
              className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 hover:text-slate-200 px-4 py-3.5 rounded-xl text-xs font-bold transition"
            >
              Close
            </button>
          </div>

        </div>
      )}

    </div>
  );
};
