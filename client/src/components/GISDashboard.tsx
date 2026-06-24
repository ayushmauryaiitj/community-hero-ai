import React, { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import { Incident, HotspotArea, CivicForecasts } from '../types';
import { 
  Map, ShieldAlert, Filter, ListOrdered, Layers, 
  MapPin, Eye, Calendar, ThumbsUp, CheckCircle, Info 
} from 'lucide-react';

interface GISDashboardProps {
  incidents: Incident[];
  onViewIncident: (incident: Incident) => void;
}

export const GISDashboard: React.FC<GISDashboardProps> = ({ incidents, onViewIncident }) => {
  const [activeTab, setActiveTab] = useState<'markers' | 'heatmap'>('markers');
  const [riskDimension, setRiskDimension] = useState<'All' | 'Potholes' | 'Garbage' | 'Water' | 'Streetlights'>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [hotspots, setHotspots] = useState<HotspotArea[]>([]);
  const [loadingForecasts, setLoadingForecasts] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const layersGroupRef = useRef<any>(null);
  const canvasOverlayRef = useRef<any>(null);

  const categories = [
    'All', 'Pothole', 'Road Damage', 'Garbage Dump', 'Illegal Waste Dumping', 
    'Water Leakage', 'Broken Streetlight', 'Open Manhole', 'Sewage Overflow', 
    'Flooding', 'Damaged Public Property', 'Traffic Signal Damage', 'Others'
  ];

  // Helper to filter categories based on the active risk dimension
  const getCategoriesForDimension = () => {
    if (riskDimension === 'All') return categories;
    if (riskDimension === 'Potholes') return ['All', 'Pothole', 'Road Damage'];
    if (riskDimension === 'Garbage') return ['All', 'Garbage Dump', 'Illegal Waste Dumping'];
    if (riskDimension === 'Water') return ['All', 'Water Leakage', 'Sewage Overflow', 'Flooding', 'Open Manhole'];
    if (riskDimension === 'Streetlights') return ['All', 'Broken Streetlight', 'Traffic Signal Damage'];
    return categories;
  };

  // Fetch forecast hotspots for the sidebar
  useEffect(() => {
    const fetchForecasts = async () => {
      setLoadingForecasts(true);
      try {
        const data = await api.getForecasts();
        setHotspots(data.hotspots || []);
      } catch (err) {
        console.error('Failed to load hotspots:', err);
      } finally {
        setLoadingForecasts(false);
      }
    };
    fetchForecasts();
  }, [incidents]);

  // Filter incidents based on selected criteria and active risk dimension
  const filteredIncidents = incidents.filter(inc => {
    // 1. Risk Dimension Filter
    let dimensionMatch = true;
    if (riskDimension === 'Potholes') {
      dimensionMatch = ['Pothole', 'Road Damage'].includes(inc.category);
    } else if (riskDimension === 'Garbage') {
      dimensionMatch = ['Garbage Dump', 'Illegal Waste Dumping'].includes(inc.category);
    } else if (riskDimension === 'Water') {
      dimensionMatch = ['Water Leakage', 'Sewage Overflow', 'Flooding', 'Open Manhole'].includes(inc.category);
    } else if (riskDimension === 'Streetlights') {
      dimensionMatch = ['Broken Streetlight', 'Traffic Signal Damage'].includes(inc.category);
    }

    // 2. Subcategory Dropdown Filter
    const catMatch = riskDimension !== 'All' 
      ? (selectedCategory === 'All' || inc.category === selectedCategory)
      : (selectedCategory === 'All' || inc.category === selectedCategory);
    
    // 3. Severity and Status Filters
    const sevMatch = selectedSeverity === 'All' || inc.severity === selectedSeverity;
    const statMatch = selectedStatus === 'All' || inc.status === selectedStatus;
    
    return dimensionMatch && catMatch && sevMatch && statMatch;
  });

  // Simple distance calculator for local frequency density (meters)
  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // meters
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
              Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    // Default center Jodhpur
    const map = L.map(mapContainerRef.current).setView([26.2389, 73.0243], 13);
    mapInstanceRef.current = map;

    // Add Tile Layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    // Create Marker Layer Group
    const layersGroup = L.layerGroup().addTo(map);
    layersGroupRef.current = layersGroup;

    // Fit bounds if there are incidents
    if (incidents.length > 0) {
      const coords = incidents.map(i => [i.lat, i.lng]);
      map.fitBounds(coords, { padding: [50, 50], maxZoom: 15 });
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Sync Markers and Heatmap Layer when data or filter changes
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !mapInstanceRef.current) return;

    const map = mapInstanceRef.current;
    
    // Clear existing markers and canvas overlays
    if (layersGroupRef.current) {
      layersGroupRef.current.clearLayers();
    }
    if (canvasOverlayRef.current) {
      map.removeLayer(canvasOverlayRef.current);
      canvasOverlayRef.current = null;
    }

    // =========================================================================
    // RENDER STANDARD PINS MODE
    // =========================================================================
    if (activeTab === 'markers') {
      filteredIncidents.forEach(inc => {
        // Create premium glowing marker based on severity and status
        const color = inc.status === 'Resolved' ? '#10b981' : // Emerald
                      inc.severity === 'Critical' ? '#ef4444' : // Red
                      inc.severity === 'High' ? '#f97316' : // Orange
                      '#facc15'; // Yellow (Medium / Low)

        const pulsing = inc.status !== 'Resolved' && (inc.severity === 'Critical' || inc.severity === 'High') 
          ? 'animate-pulse' 
          : '';

        // Glowing SVG Marker Icon
        const markerHtml = `
          <div class="relative flex items-center justify-center h-8 w-8">
            <div class="absolute inset-0 rounded-full bg-slate-950/90 border border-slate-700/60 shadow-lg shadow-black/50"></div>
            <div class="absolute h-5.5 w-5.5 rounded-full" style="background-color: ${color}22"></div>
            <div class="h-3 w-3 rounded-full ${pulsing}" style="background-color: ${color}; border: 1.5px solid #000;"></div>
            ${inc.status !== 'Resolved' && (inc.severity === 'Critical') ? `
              <div class="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-red-600 border border-slate-950 flex items-center justify-center text-[7px] font-bold text-white">!</div>
            ` : ''}
          </div>
        `;

        const icon = L.divIcon({
          html: markerHtml,
          className: 'custom-leaflet-div-icon',
          iconSize: [32, 32],
          iconAnchor: [16, 16]
        });

        const marker = L.marker([inc.lat, inc.lng], { icon }).addTo(layersGroupRef.current);

        // Bind interactive Popup
        const popupContent = document.createElement('div');
        popupContent.className = 'p-3 text-slate-100 max-w-[260px] text-xs space-y-2';
        popupContent.innerHTML = `
          <div class="flex justify-between items-start border-b border-slate-800 pb-1.5">
            <strong class="text-xs font-bold text-slate-200">${inc.category}</strong>
            <span class="text-[9px] font-mono bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">${inc.id}</span>
          </div>
          ${inc.imageUrl ? `
            <img src="${inc.imageUrl}" class="w-full h-20 object-cover rounded border border-slate-800 my-1" />
          ` : ''}
          <p class="text-[11px] text-slate-400 line-clamp-2 my-1 leading-normal">
            ${inc.description || 'No description.'}
          </p>
          <div class="flex justify-between items-center text-[10px] text-slate-500 pt-1.5 border-t border-slate-800">
            <span>👍 ${inc.upvotes} | ✅ ${inc.verifications}</span>
            <span class="font-semibold uppercase tracking-wider ${
              inc.status === 'Resolved' ? 'text-emerald-400' :
              inc.status === 'Under Investigation' ? 'text-sky-400' : 'text-amber-400'
            }">${inc.status}</span>
          </div>
          <div class="flex items-center justify-between text-[8px] font-bold pt-1.5 border-t border-slate-850">
            <span class="text-slate-500 font-mono">Priority Score: ${inc.priorityScore}/100</span>
            ${inc.isRealGemini ? `
              <span class="text-violet-400 flex items-center gap-0.5 font-extrabold">
                ✨ Powered by Gemini AI
              </span>
            ` : `
              <span class="text-slate-600 font-medium">
                ⚙️ AI Simulation Mode
              </span>
            `}
          </div>
          <button id="popup-btn-${inc.id}" class="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-1.5 rounded text-[10px] transition mt-2">
            Open AI Copilot & Details
          </button>
        `;

        marker.bindPopup(popupContent);

        // Bind click inside popup
        marker.on('popupopen', () => {
          const btn = document.getElementById(`popup-btn-${inc.id}`);
          if (btn) {
            btn.addEventListener('click', () => {
              onViewIncident(inc);
            });
          }
        });
      });
    } 
    // =========================================================================
    // RENDER RISK HEATMAP MODE (Advanced Multi-Dimensional Canvas + Blending)
    // =========================================================================
    else if (activeTab === 'heatmap') {
      const activeIncidents = filteredIncidents.filter(i => i.status !== 'Resolved');
      
      // Calculate local frequency densities for radius scaling
      const densityMap: { [id: string]: number } = {};
      activeIncidents.forEach(inc => {
        const nearbyCount = activeIncidents.filter(other => {
          if (other.id === inc.id) return false;
          return getDistance(inc.lat, inc.lng, other.lat, other.lng) <= 500;
        }).length;
        densityMap[inc.id] = nearbyCount;
      });

      // Create a custom Leaflet Canvas grid layer
      const canvasOverlay = L.gridLayer();
      
      canvasOverlay.createTile = (coords: any) => {
        const tile = document.createElement('canvas');
        const tileSize = canvasOverlay.getTileSize();
        tile.width = tileSize.x;
        tile.height = tileSize.y;
        const ctx = tile.getContext('2d');
        if (!ctx) return tile;

        // Enable lighter composite operation for blending overlapping risk zones
        ctx.globalCompositeOperation = 'lighter';

        const zoom = coords.z;

        activeIncidents.forEach(inc => {
          // Convert lat/lng to container tile pixel coordinates
          const latlng = L.latLng(inc.lat, inc.lng);
          const point = map.project(latlng, zoom);
          const tileX = coords.x * tileSize.x;
          const tileY = coords.y * tileSize.y;
          
          const x = point.x - tileX;
          const y = point.y - tileY;

          // 1. Incident Frequency impact: density scales the radius
          const density = densityMap[inc.id] || 0;
          const frequencyMultiplier = 1 + (density * 0.18); 
          const baseRadius = Math.max(8, Math.min(60, (zoom - 10) * 12));
          const radius = baseRadius * frequencyMultiplier;

          // Check if the point falls inside this tile boundary (with padding)
          if (x >= -radius && x <= tileSize.x + radius && y >= -radius && y <= tileSize.y + radius) {
            // 2. Severity weight
            let sevWeight = 1.0;
            let colorHex = '139, 92, 246'; // Purple default
            
            if (inc.severity === 'Critical') {
              sevWeight = 1.6;
              colorHex = '239, 68, 68'; // Red
            } else if (inc.severity === 'High') {
              sevWeight = 1.2;
              colorHex = '249, 115, 22'; // Orange
            } else if (inc.severity === 'Medium') {
              sevWeight = 0.8;
              colorHex = '234, 179, 8'; // Yellow
            } else {
              sevWeight = 0.45;
              colorHex = '59, 130, 246'; // Blue
            }

            // 3. Priority weight scaling
            const priorityScale = (inc.priorityScore || 50) / 100;
            
            // Calculate final composite alpha intensity
            const intensity = Math.min(1.0, 0.4 * sevWeight * (0.5 + priorityScale));

            // Draw glowing radial gradient
            const gradient = ctx.createRadialGradient(x, y, 2, x, y, radius);
            gradient.addColorStop(0, `rgba(${colorHex}, ${intensity})`);
            gradient.addColorStop(0.25, `rgba(${colorHex}, ${intensity * 0.35})`);
            gradient.addColorStop(1, `rgba(${colorHex}, 0)`);

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        return tile;
      };

      canvasOverlay.addTo(map);
      canvasOverlayRef.current = canvasOverlay;

      // =========================================================================
      // DRAW Pulsing Highlights for Classified Hotspots, Emerging Zones, and Clusters
      // =========================================================================
      hotspots.forEach(hot => {
        const areaIncidents = (hot.incidents || []).filter((i: Incident) => i.status !== 'Resolved');
        if (areaIncidents.length === 0) return;

        // Calculate geographical center of active incidents in this hotspot
        const avgLat = areaIncidents.reduce((sum: number, i: Incident) => sum + i.lat, 0) / areaIncidents.length;
        const avgLng = areaIncidents.reduce((sum: number, i: Incident) => sum + i.lng, 0) / areaIncidents.length;

        // Determine styling based on cluster classification
        let color = '#ef4444'; // Red for Critical Cluster
        let fillOpacity = 0.15;
        let className = 'pulsing-hotspot-critical';

        if (hot.hotspotType === 'High Risk Zone') {
          color = '#f97316'; // Orange
          fillOpacity = 0.12;
          className = 'pulsing-hotspot-high';
        } else if (hot.hotspotType === 'Emerging Hotspot') {
          color = '#8b5cf6'; // Purple
          fillOpacity = 0.08;
          className = 'pulsing-hotspot-emerging';
        }

        // Draw pulsing boundary circle
        const circle = L.circle([avgLat, avgLng], {
          radius: 350, // 350-meter radius representing the hazard cluster boundary
          color: color,
          weight: 2.5,
          dashArray: '5, 5',
          fillColor: color,
          fillOpacity: fillOpacity,
          className: className
        }).addTo(layersGroupRef.current);

        // Bind high-fidelity popup containing "AI Civic Risk Heatmap" details and Gemini summaries
        const popupEl = document.createElement('div');
        popupEl.className = 'p-4 text-slate-100 max-w-[280px] text-xs space-y-3';
        popupEl.innerHTML = `
          <div class="border-b border-slate-800 pb-2 flex flex-col gap-1">
            <span class="text-[9px] font-bold text-violet-400 uppercase tracking-widest block">AI Civic Risk Heatmap</span>
            <div class="flex justify-between items-center">
              <strong class="text-sm font-extrabold text-slate-200">${hot.areaName}</strong>
              <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                hot.hotspotType === 'Critical Cluster' ? 'bg-red-950/60 text-red-400 border border-red-900/50' :
                hot.hotspotType === 'High Risk Zone' ? 'bg-orange-950/60 text-orange-400 border border-orange-900/50' :
                'bg-violet-950/60 text-violet-400 border border-violet-900/50'
              }">${hot.hotspotType}</span>
            </div>
          </div>
          
          <div class="grid grid-cols-2 gap-2 text-[10px] py-1 bg-slate-950 p-2 rounded-lg border border-slate-850/40 font-bold">
            <div>
              <span class="text-slate-500 uppercase block text-[8px]">Risk Index:</span>
              <span class="text-slate-200 font-black text-xs ${
                hot.hotspotType === 'Critical Cluster' ? 'text-red-400' :
                hot.hotspotType === 'High Risk Zone' ? 'text-orange-400' : 'text-violet-400'
              }">${hot.riskScore}/100</span>
            </div>
            <div>
              <span class="text-slate-500 uppercase block text-[8px]">Active Hazards:</span>
              <span class="text-slate-200 font-black text-xs">${hot.activeIncidentsCount} Reports</span>
            </div>
          </div>
          
          <div class="space-y-1.5 pt-1">
            <span class="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Gemini Hotspot Summary</span>
            <p class="text-[11px] text-slate-300 leading-relaxed bg-slate-900/40 p-2.5 rounded-lg border border-slate-800 italic">
              "${hot.aiSummary || 'Awaiting AI cluster assessment...'}"
            </p>
          </div>
          
          <div class="flex items-center justify-between text-[8px] font-bold text-slate-500 border-t border-slate-850 pt-2">
            <span>Primary Threat: ${hot.primaryThreat}</span>
            <span class="text-violet-400">✨ Powered by Gemini AI</span>
          </div>
        `;

        circle.bindPopup(popupEl);
      });
    }

  }, [filteredIncidents, activeTab, hotspots]);

  // Handle zooming to specific hotspot areas
  const handleZoomToHotspot = (areaName: string) => {
    const areaIncidents = incidents.filter(inc => {
      const addressLower = (inc.address || '').toLowerCase();
      return addressLower.includes(areaName.toLowerCase()) || 
             (areaName.includes('Zone') && inc.address === areaName);
    });

    if (areaIncidents.length > 0 && mapInstanceRef.current) {
      const avgLat = areaIncidents.reduce((sum, i) => sum + i.lat, 0) / areaIncidents.length;
      const avgLng = areaIncidents.reduce((sum, i) => sum + i.lng, 0) / areaIncidents.length;
      mapInstanceRef.current.setView([avgLat, avgLng], 15);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 h-[calc(100vh-140px)]">
      
      {/* Sidebar - Hotspot Rankings (4 columns) */}
      <div className="xl:col-span-4 flex flex-col space-y-6 h-full overflow-y-auto pr-2">
        {/* Map Controller / Toggle */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
          <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
            <Layers className="h-5 w-5 text-violet-400" />
            GIS Display Layer
          </h2>
          
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setActiveTab('markers')}
              className={`py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border ${
                activeTab === 'markers'
                  ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-600/20'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <MapPin className="h-4 w-4" />
              Live Incident Pins
            </button>
            
            <button
              onClick={() => setActiveTab('heatmap')}
              className={`py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border ${
                activeTab === 'heatmap'
                  ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-600/20'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="h-4 w-4" />
              AI Civic Risk Heatmap
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2 border-b border-slate-800 pb-2">
            <Filter className="h-4 w-4 text-violet-400" />
            Tactical Map Filters
          </h3>

          <div className="space-y-3.5 text-xs">
            {/* AI Civic Risk Dimensions */}
            <div>
              <label className="text-slate-500 block mb-1.5 uppercase tracking-wider text-[9px] font-bold">AI Civic Risk Dimension</label>
              <div className="grid grid-cols-2 gap-1.5 mb-1">
                {(['All', 'Potholes', 'Garbage', 'Water', 'Streetlights'] as const).map(dim => (
                  <button
                    key={dim}
                    onClick={() => {
                      setRiskDimension(dim);
                      setSelectedCategory('All'); // Reset specific category on dimension shift
                    }}
                    className={`py-1.5 px-2 rounded-lg font-bold text-[9px] transition border text-center uppercase tracking-wider ${
                      riskDimension === dim
                        ? 'bg-violet-950/60 border-violet-500 text-violet-300 shadow-md shadow-violet-500/10'
                        : 'bg-slate-950 border-slate-850 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {dim === 'All' ? 'All Risks' :
                     dim === 'Potholes' ? 'Potholes' :
                     dim === 'Garbage' ? 'Garbage' :
                     dim === 'Water' ? 'Water Leakage' : 'Streetlights'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-slate-500 block mb-1">Category</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-300 focus:outline-none"
              >
                {getCategoriesForDimension().map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Severity</label>
                <select
                  value={selectedSeverity}
                  onChange={(e) => setSelectedSeverity(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-slate-300 focus:outline-none"
                >
                  <option value="All">All</option>
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Status</label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-slate-300 focus:outline-none"
                >
                  <option value="All">All</option>
                  <option value="Pending">Pending</option>
                  <option value="Under Investigation">Under Investigation</option>
                  <option value="Action Scheduled">Scheduled</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Hotspot Rankings */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex-1 flex flex-col overflow-hidden">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2 border-b border-slate-800 pb-2 flex-shrink-0">
            <ListOrdered className="h-4 w-4 text-violet-400" />
            AI Civic Hotspot Leaderboard
          </h3>

          <div className="flex-1 overflow-y-auto py-2 space-y-2.5 mt-2 pr-1">
            {loadingForecasts ? (
              <div className="text-center py-8 text-slate-500 text-xs">Awaiting calculations...</div>
            ) : hotspots.length > 0 ? (
              hotspots.map((hot, idx) => {
                const isCritical = hot.riskScore >= 75;
                const isHigh = hot.riskScore >= 50 && hot.riskScore < 75;
                
                return (
                  <div 
                    key={hot.areaName}
                    onClick={() => handleZoomToHotspot(hot.areaName)}
                    className="bg-slate-950 border border-slate-850 hover:border-slate-700 p-3 rounded-xl cursor-pointer transition flex flex-col gap-2 group relative overflow-hidden"
                  >
                    <div className="flex justify-between items-start">
                      <div className="space-y-0.5">
                        <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">
                          Rank {idx + 1} • {hot.activeIncidentsCount} active issues
                        </span>
                        <strong className="text-slate-200 text-xs font-bold group-hover:text-violet-400 transition block">
                          {hot.areaName}
                        </strong>
                      </div>
                      
                      <div className="text-right flex-shrink-0 font-bold">
                        <span className={`text-lg font-black block leading-none ${
                          isCritical ? 'text-red-500' : isHigh ? 'text-orange-400' : 'text-violet-400'
                        }`}>
                          {hot.riskScore}
                        </span>
                        <span className="text-[7px] text-slate-500 font-bold uppercase tracking-widest block mt-0.5">Risk Index</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span className={`text-[8px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        hot.hotspotType === 'Critical Cluster' ? 'bg-red-950/60 text-red-400 border border-red-900/40' :
                        hot.hotspotType === 'High Risk Zone' ? 'bg-orange-950/60 text-orange-400 border border-orange-900/40' :
                        'bg-violet-950/60 text-violet-400 border border-violet-900/40'
                      }`}>
                        🛡️ {hot.hotspotType || 'Hotspot Cluster'}
                      </span>
                      <span className="text-[8px] bg-slate-900 text-slate-400 px-2 py-0.5 rounded border border-slate-850/80 font-bold uppercase tracking-wide">
                        ⚠️ Primary: {hot.primaryThreat}
                      </span>
                    </div>

                    {hot.aiSummary && (
                      <p className="text-[10px] text-slate-400 bg-slate-900/30 p-2.5 rounded-lg border border-slate-850 leading-relaxed italic">
                        "{hot.aiSummary}"
                      </p>
                    )}
                    
                    {/* Glowing side bar indicator */}
                    <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                      isCritical ? 'bg-red-500' : isHigh ? 'bg-orange-500' : 'bg-violet-500'
                    }`} />
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8 text-slate-500 text-xs flex flex-col items-center gap-2">
                <Info className="h-5 w-5 text-slate-600" />
                No hotspots detected yet.<br />Submit reports to generate clusters.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Map Display Pane (8 columns) */}
      <div className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl relative h-full">
        <div ref={mapContainerRef} className="absolute inset-0 h-full w-full z-10" />
        
        {/* Overlay map header info */}
        <div className="absolute top-4 left-4 z-20 bg-slate-950/90 border border-slate-850 px-4 py-2.5 rounded-2xl shadow-2xl max-w-sm pointer-events-none">
          <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <Map className="h-4 w-4 text-violet-400" />
            {activeTab === 'heatmap' ? 'AI Civic Risk Heatmap' : 'Smart City GIS Intelligence'}
          </h3>
          <p className="text-[10px] text-slate-400 mt-1 leading-normal">
            Displaying {filteredIncidents.length} incidents matching current tactical filter. {activeTab === 'heatmap' ? 'Visualizing active risk density grids, emerging hotspots, and critical clusters.' : 'Displaying color-coded severity markers.'}
          </p>
        </div>
      </div>

    </div>
  );
};

