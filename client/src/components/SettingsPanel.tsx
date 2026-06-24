import React, { useState, useEffect } from 'react';
import { getGeminiApiKey, saveGeminiApiKey, clearGeminiApiKey } from '../services/api';
import { Key, CheckCircle, AlertCircle, Trash2, Cpu } from 'lucide-react';

interface SettingsPanelProps {
  onKeyChange: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ onKeyChange }) => {
  const [keyInput, setKeyInput] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    const savedKey = getGeminiApiKey();
    if (savedKey) {
      setKeyInput(savedKey);
      setIsActive(true);
      setStatusMessage('Real Gemini API Key is active.');
    } else {
      setIsActive(false);
      setStatusMessage('High-Fidelity AI Simulation Engine is active.');
    }
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (trimmed) {
      saveGeminiApiKey(trimmed);
      setIsActive(true);
      setStatusMessage('Gemini API Key saved and activated.');
      onKeyChange();
    } else {
      handleClear();
    }
  };

  const handleClear = () => {
    clearGeminiApiKey();
    setKeyInput('');
    setIsActive(false);
    setStatusMessage('API Key cleared. Switched to High-Fidelity AI Simulation Engine.');
    onKeyChange();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center space-x-3 border-b border-slate-800 pb-4">
        <Cpu className="h-8 w-8 text-violet-500" />
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">System Settings</h1>
          <p className="text-slate-400">Configure AI models, API integrations, and database endpoints.</p>
        </div>
      </div>

      {/* API Configuration Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 h-32 w-32 bg-violet-600/10 rounded-full blur-3xl -z-10" />
        
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Key className="h-5 w-5 text-violet-400" />
          Gemini API Configuration
        </h2>

        <p className="text-sm text-slate-400 mb-6 leading-relaxed">
          Community Hero AI utilizes <strong className="text-slate-200">Gemini 2.5 Flash</strong> and <strong className="text-slate-200">Gemini Vision</strong> to analyze citizen reports, detect duplicate incidents, generate action plans, and predict infrastructure risks. 
          To ensure a seamless hackathon demo, the platform operates in <span className="text-violet-400 font-semibold">Simulation Mode</span> by default, generating realistic contextual responses. Enter your Google Generative AI key below to connect to live Gemini models.
        </p>

        {/* Status indicator */}
        <div className={`p-4 rounded-xl mb-6 flex items-start gap-3 border ${
          isActive 
            ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300' 
            : 'bg-violet-950/30 border-violet-900/50 text-violet-300'
        }`}>
          {isActive ? (
            <CheckCircle className="h-5 w-5 text-emerald-400 mt-0.5 flex-shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 text-violet-400 mt-0.5 flex-shrink-0" />
          )}
          <div>
            <span className="font-bold block text-sm">
              {isActive ? 'Live Gemini Connector' : 'Intelligent Fallback Active'}
            </span>
            <p className="text-xs mt-1 text-slate-400 leading-relaxed">
              {statusMessage}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-2">
              Google Gemini API Key
            </label>
            <div className="flex gap-3">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="AIzaSy..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition"
              />
              {isActive && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="bg-slate-950 hover:bg-red-950 border border-slate-800 hover:border-red-800 text-slate-400 hover:text-red-400 p-3 rounded-xl transition flex-shrink-0"
                  title="Clear API Key"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="submit"
              className="bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold text-sm transition shadow-lg shadow-violet-600/20"
            >
              Save & Activate Key
            </button>
          </div>
        </form>
      </div>

      {/* Database Service Status */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Cpu className="h-5 w-5 text-indigo-400" />
          Database Abstraction Layer
        </h2>
        <p className="text-sm text-slate-400 mb-4 leading-relaxed">
          The database is managed through an abstract data service layer, enabling direct migration between SQL databases and Cloud firestores.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Active Database</span>
            <span className="text-sm font-bold text-slate-200 mt-1 block">SQLite v3 (Local)</span>
            <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-900 px-2 py-0.5 rounded-full inline-block mt-2 font-bold">CONNECTED</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl opacity-60">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Google Firestore</span>
            <span className="text-sm font-bold text-slate-400 mt-1 block">Firestore SDK Connector</span>
            <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full inline-block mt-2 font-bold">READY TO SWAP</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl opacity-60">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">PostgreSQL</span>
            <span className="text-sm font-bold text-slate-400 mt-1 block">Knex.js PG Client</span>
            <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full inline-block mt-2 font-bold">READY TO SWAP</span>
          </div>
        </div>
      </div>
    </div>
  );
};
