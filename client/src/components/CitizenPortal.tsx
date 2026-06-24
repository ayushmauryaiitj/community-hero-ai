import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { Incident } from '../types';
import { 
  Camera, MapPin, Search, AlertTriangle, ShieldAlert, CheckCircle, 
  ChevronRight, Info, Award, Loader2, ThumbsUp, Sparkles, RefreshCcw 
} from 'lucide-react';

interface CitizenPortalProps {
  onIncidentSubmitted: () => void;
}

export const CitizenPortal: React.FC<CitizenPortalProps> = ({ onIncidentSubmitted }) => {
  // Form State
  const [category, setCategory] = useState('Pothole');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [address, setAddress] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [lat, setLat] = useState(26.2389); // Default Jodhpur coordinates
  const [lng, setLng] = useState(73.0243);
  
  // Status State
  const [loading, setLoading] = useState(false);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [error, setError] = useState('');
  
  // Intercept States (Duplicate check)
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateScore, setDuplicateScore] = useState(0);
  const [duplicateIncident, setDuplicateIncident] = useState<Incident | null>(null);
  
  // AI Result States
  const [submittedIncident, setSubmittedIncident] = useState<Incident | null>(null);

  // Map Ref
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  const categories = [
    'Pothole', 'Road Damage', 'Garbage Dump', 'Illegal Waste Dumping', 
    'Water Leakage', 'Broken Streetlight', 'Open Manhole', 'Sewage Overflow', 
    'Flooding', 'Damaged Public Property', 'Traffic Signal Damage', 'Others'
  ];

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    
    // Import Leaflet dynamically to prevent SSR/Vite build issues
    const L = (window as any).L;
    if (!L) return;

    // Initialize Map
    const map = L.map(mapContainerRef.current).setView([lat, lng], 14);
    mapInstanceRef.current = map;

    // Add Tile Layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    // Create Draggable Marker
    const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    markerRef.current = marker;

    // Listen to dragend event
    marker.on('dragend', () => {
      const position = marker.getLatLng();
      setLat(position.lat);
      setLng(position.lng);
      reverseGeocode(position.lat, position.lng);
    });

    // Listen to map click event to move marker
    map.on('click', (e: any) => {
      const position = e.latlng;
      marker.setLatLng(position);
      setLat(position.lat);
      setLng(position.lng);
      reverseGeocode(position.lat, position.lng);
    });

    // Initial reverse geocode
    reverseGeocode(lat, lng);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Sync lat/lng back to marker/map center if updated externally (like geolocation)
  const updateMapPosition = (newLat: number, newLng: number) => {
    if (mapInstanceRef.current && markerRef.current) {
      const L = (window as any).L;
      if (!L) return;
      
      const newPos = new L.LatLng(newLat, newLng);
      markerRef.current.setLatLng(newPos);
      mapInstanceRef.current.setView(newPos, 15);
    }
  };

  // Reverse Geocode using OSM Nominatim API (Free, client-side, out-of-the-box)
  const reverseGeocode = async (latitude: number, longitude: number) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
      );
      if (response.ok) {
        const data = await response.json();
        setAddress(data.display_name || `Zone ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      }
    } catch (err) {
      console.warn('Reverse geocoding failed, using coordinates as address:', err);
      setAddress(`Zone ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
    }
  };

  // Geocode Address Search
  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setSearchingAddress(true);
    setError('');

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`
      );
      if (response.ok) {
        const data = await response.json();
        if (data && data.length > 0) {
          const result = data[0];
          const newLat = parseFloat(result.lat);
          const newLng = parseFloat(result.lon);
          setLat(newLat);
          setLng(newLng);
          setAddress(result.display_name);
          updateMapPosition(newLat, newLng);
        } else {
          setError('Address not found. Please try adjusting your search terms.');
        }
      }
    } catch (err) {
      console.error('Address search failed:', err);
      setError('Geocoding service unavailable.');
    } finally {
      setSearchingAddress(false);
    }
  };

  // Get current location
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const newLat = position.coords.latitude;
        const newLng = position.coords.longitude;
        setLat(newLat);
        setLng(newLng);
        updateMapPosition(newLat, newLng);
        reverseGeocode(newLat, newLng);
        setLoading(false);
      },
      (err) => {
        console.error('Geolocation error:', err);
        setError('Unable to retrieve your location. Please pin it manually.');
        setLoading(false);
      },
      { enableHighAccuracy: true }
    );
  };

  // File Upload Handlers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Submit Draft (Handles duplicate interception and AI generation)
  const handleSubmit = async (e: React.FormEvent, force = false) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please provide a description of the civic issue.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const draft = {
        category,
        description,
        imageUrl: imagePreview || undefined,
        latitude: lat,
        longitude: lng,
        address
      };

      const res = await api.createIncident(draft, force);

      // Check if duplicate intercepted
      if ('isDuplicate' in res && res.isDuplicate) {
        setDuplicateScore(res.similarityScore);
        setDuplicateIncident(res.duplicateIncident);
        setShowDuplicateModal(true);
        setLoading(false);
      } else {
        // Successful submission of a unique report
        setSubmittedIncident(res as Incident);
        setShowDuplicateModal(false);
        setLoading(false);
        onIncidentSubmitted();
        // Clear form
        setDescription('');
        setImageFile(null);
        setImagePreview('');
      }
    } catch (err: any) {
      console.error('Submission failed:', err);
      setError(err.message || 'Failed to submit report. Please try again.');
      setLoading(false);
    }
  };

  // Support Existing Incident (Increments upvote/verification of the duplicate)
  const handleSupportDuplicate = async () => {
    if (!duplicateIncident) return;
    
    setLoading(true);
    try {
      const userId = 'citizen_' + Math.floor(Math.random() * 10000);
      // Upvote and Verify the existing incident
      await api.voteIncident(duplicateIncident.id, userId, false); // upvote
      await api.voteIncident(duplicateIncident.id, userId, true);  // verify
      
      // Reset form and show success indicator
      setDescription('');
      setImageFile(null);
      setImagePreview('');
      setShowDuplicateModal(false);
      onIncidentSubmitted();
      alert(`Thank you! You have successfully upvoted and verified the existing report (${duplicateIncident.id}). Priority elevated.`);
    } catch (err: any) {
      console.error('Failed to support duplicate:', err);
      setError(err.message || 'Failed to upvote report.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex items-center space-x-3 border-b border-slate-800 pb-4">
        <MapPin className="h-8 w-8 text-violet-500" />
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Citizen Reporting Portal</h1>
          <p className="text-slate-400">File a civic complaint. The smart city AI agent will automatically categorize and dispatch your report.</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-950/40 border border-red-800/60 text-red-300 p-4 rounded-xl flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Main Form Layout */}
      {!submittedIncident ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Form Content - Left side */}
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
            <h2 className="text-xl font-bold text-slate-200">File Infrastructure Hazard</h2>
            
            <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-5">
              {/* Category Selector */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-2">
                  Issue Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition"
                >
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-2">
                  Describe the Issue
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  rows={4}
                  placeholder="Provide specific details e.g., 'A 2-foot deep pothole on the middle lane of Shastri Road, right opposite Jodhpur Sweet Home. Major safety hazard for bikes.'"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition resize-none"
                />
              </div>

              {/* Image Upload */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 tracking-wider mb-2">
                  Visual Evidence (Photo upload)
                </label>
                <div className="flex items-center justify-center w-full">
                  <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-slate-800 hover:border-violet-500/50 bg-slate-950 rounded-xl cursor-pointer transition relative overflow-hidden group">
                    {imagePreview ? (
                      <div className="absolute inset-0 w-full h-full">
                        <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                          <Camera className="h-8 w-8 text-slate-200" />
                          <span className="ml-2 text-sm text-slate-200 font-semibold">Change Photo</span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <Camera className="h-10 w-10 text-slate-500 mb-3 group-hover:text-violet-400 transition" />
                        <p className="mb-2 text-sm text-slate-300 font-semibold">
                          <span className="text-violet-400">Click to upload</span> or drag and drop
                        </p>
                        <p className="text-xs text-slate-500">PNG, JPG or WEBP (Max 15MB)</p>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex justify-between items-center">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Sparkles className="h-4 w-4 text-violet-400 animate-pulse" />
                  AI will analyze risk, costs, and checklist.
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-violet-600 hover:bg-violet-500 active:bg-violet-700 disabled:bg-violet-800 text-white font-bold px-8 py-3.5 rounded-xl text-sm transition shadow-lg shadow-violet-600/25 flex items-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      AI Analyzing Report...
                    </>
                  ) : (
                    'Submit Report to City Council'
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Map Location - Right side */}
          <div className="lg:col-span-5 flex flex-col space-y-4">
            {/* Address search form */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-2xl">
              <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-violet-400" />
                Select Incident Location
              </h3>
              
              <form onSubmit={handleAddressSearch} className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search street, area, landmark..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-violet-500 transition"
                />
                <button
                  type="submit"
                  disabled={searchingAddress}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1"
                >
                  {searchingAddress ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      <Search className="h-3.5 w-3.5" />
                      Search
                    </>
                  )}
                </button>
              </form>

              <button
                type="button"
                onClick={handleUseCurrentLocation}
                className="w-full bg-slate-950 hover:bg-violet-950/20 border border-slate-800 hover:border-violet-800/40 text-violet-400 hover:text-violet-300 py-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                <MapPin className="h-3.5 w-3.5" />
                Use Current Geolocation
              </button>
            </div>

            {/* Map Window Container */}
            <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl min-h-[350px] relative">
              <div ref={mapContainerRef} className="absolute inset-0 h-full w-full z-10" />
              
              {/* Floating coordinates indicator */}
              <div className="absolute bottom-4 left-4 z-20 bg-slate-950/90 border border-slate-800 px-3 py-1.5 rounded-lg text-[10px] font-mono text-slate-400">
                Lat: {lat.toFixed(5)} | Lng: {lng.toFixed(5)}
              </div>
            </div>

            {/* Selected Address Display */}
            <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl text-xs flex items-start gap-2.5 shadow-md">
              <Info className="h-4 w-4 text-violet-400 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-300 block font-semibold mb-0.5">Assigned Incident Address:</strong>
                <span className="text-slate-400 leading-normal">{address || 'Locating pin point...'}</span>
              </div>
            </div>
          </div>
          
        </div>
      ) : (
        // =====================================================================
        // AI REPORT ANALYSIS SUCCESS STATE
        // =====================================================================
        <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
          {/* Success Banner */}
          <div className="bg-emerald-950/30 border border-emerald-800/60 rounded-2xl p-6 flex items-start gap-4 shadow-xl">
            <CheckCircle className="h-8 w-8 text-emerald-400 mt-0.5 flex-shrink-0" />
            <div>
              <span className="text-xs bg-emerald-950 text-emerald-400 border border-emerald-900 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Report Logged</span>
              <h2 className="text-2xl font-bold text-slate-100 mt-2">Civic Hazard Registered & Analyzed</h2>
              <p className="text-slate-400 text-sm mt-1 leading-relaxed">
                Incident ID <span className="font-mono text-slate-200 font-bold">{submittedIncident.id}</span> has been saved to SQLite storage. The Community Hero AI engine has generated the emergency priority and municipal copilot dispatch plans.
              </p>
            </div>
          </div>

          {/* AI Analysis Layout */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left Main Card */}
            <div className="md:col-span-2 space-y-6">
              {/* Executive Assessment */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <h3 className="text-lg font-bold border-b border-slate-800 pb-3 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-violet-400 animate-pulse" />
                    AI Executive Assessment
                  </span>
                  {submittedIncident.isRealGemini ? (
                    <span className="bg-violet-950/45 text-violet-300 border border-violet-800/50 px-2 py-0.5 rounded-lg text-[9px] font-bold flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-violet-400 animate-pulse" />
                      Powered by Gemini AI
                    </span>
                  ) : (
                    <span className="bg-slate-950 text-slate-400 border border-slate-850 px-2 py-0.5 rounded-lg text-[9px] font-bold">
                      AI Simulation Mode
                    </span>
                  )}
                </h3>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Category</span>
                    <span className="text-sm font-extrabold text-slate-200 mt-1 block">{submittedIncident.category}</span>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Severity</span>
                    <span className={`text-sm font-extrabold mt-1 block ${
                      submittedIncident.severity === 'Critical' ? 'text-red-400' :
                      submittedIncident.severity === 'High' ? 'text-orange-400' :
                      submittedIncident.severity === 'Medium' ? 'text-yellow-400' : 'text-green-400'
                    }`}>{submittedIncident.severity}</span>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Priority Score</span>
                    <span className="text-sm font-extrabold text-violet-400 mt-1 block">{submittedIncident.priorityScore}/100</span>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Risk Level</span>
                    <span className="text-sm font-extrabold text-slate-200 mt-1 block">{submittedIncident.riskLevel}</span>
                  </div>
                </div>

                <div className="space-y-3 pt-2 text-sm leading-relaxed">
                  <p>
                    <strong className="text-slate-300 block mb-1">Citizen Brief:</strong>
                    <span className="text-slate-400">{submittedIncident.citizenSummary}</span>
                  </p>
                  <p>
                    <strong className="text-slate-300 block mb-1">Municipal Dispatch Brief:</strong>
                    <span className="text-slate-400 font-medium italic">"{submittedIncident.authoritySummary}"</span>
                  </p>
                </div>
              </div>

              {/* AI Visual Verification */}
              {submittedIncident.imageAnalysis && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="text-lg font-bold border-b border-slate-800 pb-3 flex justify-between items-center gap-2 text-indigo-400">
                    <span className="flex items-center gap-2">
                      <Camera className="h-5 w-5 text-indigo-400" />
                      AI Visual Verification
                    </span>
                    <span className="bg-indigo-950/50 text-indigo-300 border border-indigo-800/40 px-2.5 py-0.5 rounded-lg text-[10px] font-black">
                      {submittedIncident.imageAnalysis.confidenceScore}% Confidence
                    </span>
                  </h3>

                  <div className="space-y-4 text-sm leading-relaxed">
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">Detected Visual Hazards</span>
                      <div className="flex flex-wrap gap-1.5">
                        {submittedIncident.imageAnalysis.detectedHazards.map((hazard, i) => (
                          <span key={i} className="bg-indigo-950/40 text-indigo-300 border border-indigo-900/60 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider">
                            ⚠️ {hazard}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 pt-1">
                      <p>
                        <strong className="text-slate-300 block mb-1">Visual Evidence Summary:</strong>
                        <span className="text-slate-400">{submittedIncident.imageAnalysis.imageSummary}</span>
                      </p>
                      <p>
                        <strong className="text-slate-300 block mb-1">Telemetry Comparison:</strong>
                        <span className="text-slate-400 italic">"{submittedIncident.imageAnalysis.descriptionComparison}"</span>
                      </p>
                      <p>
                        <strong className="text-slate-300 block mb-1">Visual Risk Assessment:</strong>
                        <span className="text-slate-400">{submittedIncident.imageAnalysis.riskAssessment}</span>
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Safety Recommendations */}
              <div className="bg-violet-950/10 border border-violet-900/30 rounded-2xl p-6 shadow-xl">
                <h3 className="text-lg font-bold text-violet-400 mb-3 flex items-center gap-2">
                  <Award className="h-5 w-5 text-violet-400" />
                  🛡️ AI Safety Recommendations for Citizens
                </h3>
                <div className="text-sm text-slate-400 leading-relaxed pl-2 prose prose-invert">
                  {submittedIncident.safetyRecommendations ? (
                    <div className="space-y-2 whitespace-pre-line">
                      {submittedIncident.safetyRecommendations.replace(/\*/g, '•')}
                    </div>
                  ) : (
                    'Stay clear of the hazard area and monitor local traffic advisories.'
                  )}
                </div>
              </div>
            </div>

            {/* Right Dispatch Card */}
            <div className="md:col-span-1 space-y-6">
              {/* Agency Dispatch details */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <h3 className="text-base font-bold border-b border-slate-800 pb-3 flex items-center gap-2 text-indigo-400">
                  <ShieldAlert className="h-4 w-4" />
                  AI Authority Copilot
                </h3>
                
                <div className="space-y-3.5 text-xs">
                  <div className="flex justify-between border-b border-slate-950 pb-2">
                    <span className="text-slate-500 font-medium">Assigned Agency:</span>
                    <span className="text-slate-200 font-bold text-right max-w-[150px] truncate" title={submittedIncident.department}>
                      {submittedIncident.department}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-950 pb-2">
                    <span className="text-slate-500 font-medium">Recommended Team:</span>
                    <span className="text-slate-200 font-bold">{submittedIncident.copilotDetails.repairTeam}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-950 pb-2">
                    <span className="text-slate-500 font-medium">Cost Category:</span>
                    <span className="text-indigo-400 font-extrabold">{submittedIncident.copilotDetails.costCategory}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-950 pb-2">
                    <span className="text-slate-500 font-medium">Est. Resolution:</span>
                    <span className="text-violet-400 font-bold">{submittedIncident.copilotDetails.resolutionEstimate}</span>
                  </div>
                </div>

                {/* Copilot Action Plan */}
                <div className="pt-2">
                  <strong className="text-xs font-semibold text-slate-400 block mb-3 uppercase tracking-wider">Municipal Action Plan:</strong>
                  <div className="space-y-3">
                    {submittedIncident.actionPlan.map((step, idx) => (
                      <div key={idx} className="flex gap-2 text-xs leading-normal">
                        <div className="h-4 w-4 rounded bg-slate-950 border border-slate-800 flex items-center justify-center text-[10px] text-violet-400 font-mono font-bold mt-0.5 flex-shrink-0">
                          {idx + 1}
                        </div>
                        <span className="text-slate-400">{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Reset view button */}
              <button
                type="button"
                onClick={() => setSubmittedIncident(null)}
                className="w-full bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 py-3.5 rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 shadow-md"
              >
                <RefreshCcw className="h-4 w-4" />
                Report Another Incident
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          DUPLICATE INTERCEPTION MODAL (similarity > 80%)
          ======================================================================= */}
      {showDuplicateModal && duplicateIncident && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-filter backdrop-blur-md flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full p-6 shadow-2xl relative space-y-6 max-h-[90vh] overflow-y-auto">
            
            <div className="flex items-start gap-4 border-b border-slate-800 pb-4">
              <div className="h-12 w-12 rounded-2xl bg-amber-950/50 border border-amber-800/60 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="h-6 w-6 text-amber-400" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-slate-100">Possible Existing Incident Found</h3>
                <p className="text-slate-400 text-sm mt-1">
                  Our AI engine detected an active report matches your coordinates, category, and visual evidence with <span className="text-amber-400 font-bold">{duplicateScore}% similarity</span>.
                </p>
              </div>
            </div>

            {/* Side-by-side comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Existing Incident */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
                <span className="text-[10px] bg-indigo-950 text-indigo-300 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border border-indigo-900">
                  Existing Active Report ({duplicateIncident.id})
                </span>
                
                {duplicateIncident.imageUrl && (
                  <img src={duplicateIncident.imageUrl} alt="Existing Report" className="w-full h-32 object-cover rounded-lg border border-slate-800" />
                )}
                
                <div className="space-y-2 text-xs leading-relaxed">
                  <p>
                    <strong className="text-slate-400 block font-semibold">Category:</strong>
                    <span className="text-slate-200 font-bold">{duplicateIncident.category}</span>
                  </p>
                  <p>
                    <strong className="text-slate-400 block font-semibold">Description:</strong>
                    <span className="text-slate-400 block max-h-20 overflow-y-auto pr-1">{duplicateIncident.description}</span>
                  </p>
                  <p>
                    <strong className="text-slate-400 block font-semibold">Address:</strong>
                    <span className="text-slate-400">{duplicateIncident.address}</span>
                  </p>
                  <div className="flex justify-between pt-2 border-t border-slate-900 text-slate-500">
                    <span>👍 {duplicateIncident.upvotes} Upvotes</span>
                    <span>✅ {duplicateIncident.verifications} Verifications</span>
                  </div>
                </div>
              </div>

              {/* Your New Incident Draft */}
              <div className="bg-slate-950/40 border border-slate-800/40 rounded-2xl p-4 space-y-3 relative">
                <span className="text-[10px] bg-slate-800 text-slate-400 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border border-slate-700">
                  Your Draft Report
                </span>
                
                {imagePreview && (
                  <img src={imagePreview} alt="Your Preview" className="w-full h-32 object-cover rounded-lg border border-slate-800/40" />
                )}

                <div className="space-y-2 text-xs leading-relaxed">
                  <p>
                    <strong className="text-slate-400 block font-semibold">Category:</strong>
                    <span className="text-slate-200 font-bold">{category}</span>
                  </p>
                  <p>
                    <strong className="text-slate-400 block font-semibold">Description:</strong>
                    <span className="text-slate-400 block max-h-20 overflow-y-auto pr-1">{description}</span>
                  </p>
                  <p>
                    <strong className="text-slate-400 block font-semibold">Address:</strong>
                    <span className="text-slate-400">{address}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive choices */}
            <div className="pt-4 border-t border-slate-800 flex flex-col md:flex-row justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-5 py-3 rounded-xl text-xs font-bold transition md:order-1"
              >
                Go Back & Edit Draft
              </button>
              
              <button
                type="button"
                onClick={(e) => handleSubmit(e, true)}
                disabled={loading}
                className="bg-slate-950 hover:bg-red-950/20 border border-slate-800 hover:border-red-900/40 text-red-400 hover:text-red-300 px-5 py-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 md:order-2"
              >
                Continue Creating New Report
              </button>

              <button
                type="button"
                onClick={handleSupportDuplicate}
                disabled={loading}
                className="bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white px-6 py-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 shadow-lg shadow-violet-600/20 md:order-3 flex-1"
              >
                <ThumbsUp className="h-4 w-4" />
                Join Existing Report (Upvote & Verify)
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
