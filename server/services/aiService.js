const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');

// Haversine formula to calculate distance between two coordinates in meters
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // metres
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in meters
}

// Simple Jaccard similarity for descriptions
function calculateTextSimilarity(str1, str2) {
  if (!str1 || !str2) return 0;
  
  const words1 = new Set(str1.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length > 2));
  const words2 = new Set(str2.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length > 2));
  
  if (words1.size === 0 || words2.size === 0) return 0;
  
  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);
  
  return intersection.size / union.size;
}

// Extract geographic neighborhood names from address strings or fall back to lat/lng groups
function extractAreaName(address, lat, lng) {
  if (!address) {
    return `Zone ${lat.toFixed(3)}, ${lng.toFixed(3)}`;
  }
  
  const addressLower = address.toLowerCase();
  
  const zones = [
    { name: 'Shastri Nagar', keywords: ['shastri nagar', 'shastri'] },
    { name: 'Ratanada', keywords: ['ratanada', 'ratanada road'] },
    { name: 'Paota', keywords: ['paota', 'paota circle'] },
    { name: 'Sardarpura', keywords: ['sardarpura', 'sardarpura road'] },
    { name: 'Chopasni Housing Board', keywords: ['chopasni', 'chb'] },
    { name: 'Basni', keywords: ['basni', 'basni industrial'] },
    { name: 'Banar Road', keywords: ['banar', 'banar road'] },
    { name: 'Maha Mandir', keywords: ['maha mandir', 'mahamandir'] }
  ];
  
  for (const zone of zones) {
    if (zone.keywords.some(keyword => addressLower.includes(keyword))) {
      return zone.name;
    }
  }
  
  const parts = address.split(',');
  if (parts.length > 1) {
    const locality = parts[1].trim();
    if (locality && locality.length > 3 && !/^[0-9]/.test(locality)) {
      return locality;
    }
  }
  
  return parts[0].trim() || `Zone ${lat.toFixed(3)}, ${lng.toFixed(3)}`;
}

// Helper function to handle retries for async functions
async function callWithRetry(fn, retries = 3, delay = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries - 1) {
        throw err; // Out of retries, propagate error
      }
      console.warn(`Gemini API call failed (attempt ${i + 1}/${retries}). Retrying in ${delay}ms...`, err);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

// Helper to extract the neighborhood with the highest active incident count for a category
function getTopActiveAreaForCategory(incidents, targetCategories) {
  const matchingActive = incidents.filter(i => targetCategories.includes(i.category) && i.status !== 'Resolved');
  if (matchingActive.length === 0) return null;
  
  const areaCounts = {};
  matchingActive.forEach(inc => {
    const areaName = extractAreaName(inc.address, inc.lat, inc.lng);
    areaCounts[areaName] = (areaCounts[areaName] || 0) + 1;
  });
  
  let topArea = null;
  let maxCount = 0;
  Object.keys(areaCounts).forEach(area => {
    if (areaCounts[area] > maxCount) {
      maxCount = areaCounts[area];
      topArea = area;
    }
  });
  
  return { areaName: topArea, count: maxCount };
}

// Dynamic predictive risk engine analyzing Frequency, Severity, Clusters, and Delays
function calculateCategoryRisk(incidents, targetCategories, categoryName) {
  const matchingAll = incidents.filter(i => targetCategories.includes(i.category));
  const matchingActive = matchingAll.filter(i => i.status !== 'Resolved');
  const matchingResolved = matchingAll.filter(i => i.status === 'Resolved');
  
  // 1. FREQUENCY ANALYSIS
  const now = new Date().getTime();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const fourteenDaysAgo = now - 14 * 24 * 60 * 60 * 1000;
  
  const recentReports = matchingAll.filter(i => new Date(i.timestamp).getTime() >= sevenDaysAgo).length;
  const priorReports = matchingAll.filter(i => {
    const t = new Date(i.timestamp).getTime();
    return t >= fourteenDaysAgo && t < sevenDaysAgo;
  }).length;
  
  let trend = 'Stable';
  let velocityFactor = 1.0;
  if (recentReports > priorReports && recentReports > 0) {
    trend = 'Increasing';
    velocityFactor = 1.25;
  } else if (recentReports < priorReports && priorReports > 0) {
    trend = 'Decreasing';
    velocityFactor = 0.75;
  }
  
  // 2. SEVERITY WEIGHTING (Active incidents only)
  let severityWeightSum = 0;
  matchingActive.forEach(i => {
    let weight = 15; // Medium baseline
    if (i.severity === 'Critical') weight = 40;
    else if (i.severity === 'High') weight = 25;
    else if (i.severity === 'Medium') weight = 15;
    else if (i.severity === 'Low') weight = 5;
    severityWeightSum += weight;
  });
  
  // 3. LOCATION CLUSTERS (Spatial Density within 300 meters)
  let clusterPairs = 0;
  for (let i = 0; i < matchingActive.length; i++) {
    for (let j = i + 1; j < matchingActive.length; j++) {
      const dist = calculateDistance(
        matchingActive[i].lat, matchingActive[i].lng,
        matchingActive[j].lat, matchingActive[j].lng
      );
      if (dist <= 300) {
        clusterPairs++;
      }
    }
  }
  const clusteringRiskScore = Math.min(25, clusterPairs * 5);
  
  // 4. RESOLUTION DELAYS (Calculated from real database timestamps)
  let avgDelayDays = 2.0; // Baseline if no resolved incidents exist yet
  let resolvedWithTimestamps = 0;
  let totalDelayMs = 0;
  
  matchingResolved.forEach(i => {
    if (i.resolvedAt) {
      const created = new Date(i.timestamp).getTime();
      const resolved = new Date(i.resolvedAt).getTime();
      if (resolved > created) {
        totalDelayMs += (resolved - created);
        resolvedWithTimestamps++;
      }
    }
  });
  
  if (resolvedWithTimestamps > 0) {
    avgDelayDays = totalDelayMs / (resolvedWithTimestamps * 24 * 60 * 60 * 1000);
  } else {
    // Fallback: check overall database resolved average
    const allResolved = incidents.filter(i => i.status === 'Resolved' && i.resolvedAt);
    if (allResolved.length > 0) {
      let dbDelayMs = 0;
      allResolved.forEach(i => {
        const created = new Date(i.timestamp).getTime();
        const resolved = new Date(i.resolvedAt).getTime();
        if (resolved > created) {
          dbDelayMs += (resolved - created);
        }
      });
      avgDelayDays = dbDelayMs / (allResolved.length * 24 * 60 * 60 * 1000);
    }
  }
  
  // Resolution delay multiplier
  let delayMultiplier = 1.0;
  if (avgDelayDays > 2.0) {
    delayMultiplier = Math.min(1.4, 1.0 + (avgDelayDays - 2.0) * 0.1);
  } else {
    delayMultiplier = Math.max(0.7, 0.7 + (avgDelayDays / 6.67));
  }
  
  // COMPOSITE RISK CALCULATION
  const activeCountRisk = matchingActive.length * 8;
  const recentFrequencyRisk = recentReports * 10;
  const severityRisk = severityWeightSum * 0.7;
  
  const baseRisk = activeCountRisk + recentFrequencyRisk + severityRisk + clusteringRiskScore;
  let finalScore = baseRisk * velocityFactor * delayMultiplier;
  
  // Zero active + zero recent = low background wear-and-tear
  if (matchingActive.length === 0 && recentReports === 0) {
    finalScore = 12;
  }
  
  const score = Math.min(98, Math.max(10, Math.round(finalScore)));
  
  let riskLevel = 'Low';
  if (score >= 80) riskLevel = 'Extreme';
  else if (score >= 60) riskLevel = 'High';
  else if (score >= 40) riskLevel = 'Moderate';
  
  // Dynamic recommendations incorporating real location, volume, and delays
  const topActiveArea = getTopActiveAreaForCategory(incidents, targetCategories);
  const activeCount = matchingActive.length;
  let recommendation = '';
  
  if (categoryName === 'Potholes') {
    if (score >= 80) {
      recommendation = `EXTREME DANGER: ${activeCount} active road hazards detected, concentrated primarily in ${topActiveArea?.areaName || 'key zones'} (${topActiveArea?.count || activeCount} active). With average repair delays at ${avgDelayDays.toFixed(1)} days, structural road degradation is accelerating. Immediate emergency dispatch of Asphalt Pavement Crew Alpha is required for intensive patching.`;
    } else if (score >= 60) {
      recommendation = `HIGH RISK: Cumulative pavement strain is elevated. ${activeCount} active road hazards reported, with ${topActiveArea?.areaName || 'key neighborhoods'} as the primary hotspot. Schedule micro-surfacing and structural asphalt sealing within 48 hours to prevent severe vehicle accidents.`;
    } else if (score >= 40) {
      recommendation = `MODERATE RISK: Road conditions display moderate wear. Average resolution delay is ${avgDelayDays.toFixed(1)} days. Recommend patching minor surface cracks in ${topActiveArea?.areaName || 'commuter grids'} before next heavy traffic surge.`;
    } else {
      recommendation = `LOW RISK: Road conditions are stable across all grids. No major active pavement failures. Continue routine bi-weekly drive-by structural inspections and minor crack sealing.`;
    }
  } else if (categoryName === 'Waterlogging') {
    if (score >= 80) {
      recommendation = `EXTREME DANGER: Severe drainage blockages or pipe ruptures reported. Hotspot concentrated in ${topActiveArea?.areaName || 'low-lying areas'} (${topActiveArea?.count || activeCount} active leaks/floods). Average response delay stands at ${avgDelayDays.toFixed(1)} days. Deploy high-capacity hydro-jetting pumps immediately to clear storm channels.`;
    } else if (score >= 60) {
      recommendation = `HIGH RISK: Hydraulic systems are under significant strain. ${activeCount} active drainage/leakage hazards reported. Recommend immediate storm drain clearing and inspection of water pump stations in ${topActiveArea?.areaName || 'vulnerable areas'}.`;
    } else if (score >= 40) {
      recommendation = `MODERATE RISK: Minor drainage clogging and pipe seepage detected. Average repair delay is ${avgDelayDays.toFixed(1)} days. Clean roadside catch basins in ${topActiveArea?.areaName || 'residential sectors'} and verify gate valve seals.`;
    } else {
      recommendation = `LOW RISK: City hydraulic lines and storm drains are functioning within normal parameters. Continue routine bi-monthly silt removal and gate valve testing.`;
    }
  } else if (categoryName === 'Garbage') {
    if (score >= 80) {
      recommendation = `EXTREME DANGER: Critical waste saturation. ${activeCount} major garbage overflow hazards reported, with severe dumping in ${topActiveArea?.areaName || 'commercial zones'}. Average clearance delay is ${avgDelayDays.toFixed(1)} days. Dispatch heavy loaders and dump trucks immediately for comprehensive sanitization and install surveillance cameras.`;
    } else if (score >= 60) {
      recommendation = `HIGH RISK: Waste accumulation is exceeding collection capacity. ${activeCount} active dumps reported. Recommend doubling the frequency of municipal bin clearance and placing public warning signs in ${topActiveArea?.areaName || 'high-density sectors'}.`;
    } else if (score >= 40) {
      recommendation = `MODERATE RISK: Moderate waste overflow noted. Average clearance delay is ${avgDelayDays.toFixed(1)} days. Increase recycling bin placements and schedule bi-weekly neighborhood collection rounds in ${topActiveArea?.areaName || 'residential areas'}.`;
    } else {
      recommendation = `LOW RISK: Sanitation indices are optimal. All public waste containers are cleared on schedule. Continue routine daily collections and community awareness initiatives.`;
    }
  } else if (categoryName === 'Streetlights') {
    if (score >= 80) {
      recommendation = `EXTREME DANGER: Widespread darkness zones reported. ${activeCount} active electrical hazards/broken lights, heavily clustering in ${topActiveArea?.areaName || 'key streets'}. Average repair delay is ${avgDelayDays.toFixed(1)} days. Emergency dispatch of Electrical Grid Crew Gamma is required for wiring restoration.`;
    } else if (score >= 60) {
      recommendation = `HIGH RISK: Elevated public safety hazard due to lighting failures. ${activeCount} active streetlight reports. Schedule immediate bulb and photocell replacements along major thoroughfares in ${topActiveArea?.areaName || 'unlit neighborhoods'}.`;
    } else if (score >= 40) {
      recommendation = `MODERATE RISK: Isolated bulb burnouts reported. Average electrical repair delay is ${avgDelayDays.toFixed(1)} days. Conduct evening lighting audits and replace flickering lamps in ${topActiveArea?.areaName || 'suburban blocks'}.`;
    } else {
      recommendation = `LOW RISK: City electrical grids and public illumination systems are stable. Continue routine monthly smart LED upgrades and sensor calibrations.`;
    }
  }
  
  return {
    score,
    riskLevel,
    trend,
    recommendation
  };
}

function generateSimulatedHotspotSummary(areaName, primaryThreat, activeCount, riskScore) {
  const threats = {
    'Pothole': `Severe road surface damage detected. ${activeCount} active pavement fractures pose immediate tire blowout and vehicle collision risks. Recommend urgent deployment of PWD Asphalt Patching Crew Alpha.`,
    'Road Damage': `Structural pavement wear and cracking. ${activeCount} active road hazards are causing traffic bottlenecks. Recommend micro-surfacing and lane closures for repair.`,
    'Garbage Dump': `Uncontrolled municipal waste accumulation. ${activeCount} active refuse heaps present severe sanitation and rodent infestation hazards. Recommend Solid Waste Division dump truck evacuation.`,
    'Illegal Waste Dumping': `Unauthorized industrial or commercial waste disposal. ${activeCount} active illegal dumps reported. Recommend night patrols and sanitation cleanup teams.`,
    'Water Leakage': `Sub-surface municipal water main leakage. ${activeCount} active pipe fractures are causing roadway flooding and fresh water waste. Recommend PHED hydraulic sealing squad.`,
    'Sewage Overflow': `Clogged sewer mains causing roadway backflow. ${activeCount} active sewage leaks pose biohazard and extreme odor risks. Recommend high-pressure hydro-jetting dispatch.`,
    'Flooding': `Severe storm water accumulation. ${activeCount} active flooding incidents are blocking major thoroughfares. Recommend deploying high-capacity emergency de-watering pumps.`,
    'Open Manhole': `Critical public safety hazard with ${activeCount} missing manhole covers. Severe fall danger for pedestrians and cyclists. Recommend emergency crew dispatch for immediate cover replacement.`,
    'Broken Streetlight': `Extensive darkness zones. ${activeCount} non-functional streetlights are elevating local security and accident risks. Recommend Municipal Electricity Board bulb and sensor replacement.`,
    'Traffic Signal Damage': `Malfunctioning traffic control units. ${activeCount} damaged signals are creating gridlock and intersection collision threats. Recommend urgent transit technician dispatch.`,
    'Damaged Public Property': `Vandalized public benches and park fixtures. ${activeCount} damaged assets reported. Recommend routine repair by Parks maintenance crew.`,
    'Others': `Multiple active civic hazards. ${activeCount} minor issues reported. Recommend routine inspection by neighborhood maintenance squad.`
  };
  
  return threats[primaryThreat] || `Multiple overlapping civic hazards (${activeCount} active). Cumulative risk index stands at ${riskScore}/100. Recommend comprehensive multi-department inspection and dispatch.`;
}

const aiService = {
  /**
   * Performs AI analysis on a citizen report (image + description + category + location).
   * Automatically retries on failure and falls back to simulation mode if both fail.
   */
  async analyzeReport(description, imageBase64, customApiKey, categoryInput, addressInput, latInput, lngInput) {
    const apiKey = customApiKey || process.env.GEMINI_API_KEY;
    
    if (apiKey) {
      try {
        // Build the call inside a retry block
        const genAI = new GoogleGenerativeAI(apiKey);
        
        let prompt = `
          You are the AI Engine of "Community Hero AI" - a smart city civic resolution platform.
          Analyze the following civic issue report filed by a citizen in real time:
          
          Citizen Description: "${description}"
          Citizen Selected Category: "${categoryInput || 'Uncategorized'}"
          Incident Location: "${addressInput || 'Unknown Coordinates'}" (Coordinates: Lat ${latInput || 'N/A'}, Lng ${lngInput || 'N/A'})
          
          Based on this information and the attached image (if provided), generate a detailed, structured analysis.
          If an image is provided, you MUST perform image-based civic hazard detection (Gemini Vision) and populate the "imageAnalysis" section of the schema.
          
          You MUST respond with a JSON object strictly matching the following schema. Do NOT include any markdown or code fences like \`\`\`json. Return only raw JSON.
          
          Schema:
          {
            "category": "string (Refined category, choosing from: Pothole, Road Damage, Garbage Dump, Illegal Waste Dumping, Water Leakage, Broken Streetlight, Open Manhole, Sewage Overflow, Flooding, Damaged Public Property, Traffic Signal Damage, Others)",
            "severity": "Low" | "Medium" | "High" | "Critical",
            "priorityScore": 0-100 (integer representing emergency level, where Critical is 85-100, High 65-84, Medium 40-64, Low 0-39),
            "safetyWarning": "string (bulleted markdown safety warning tips for citizens near this hazard)",
            "executiveSummary": "string (a friendly 1-2 sentence description for citizens summarizing the issue and expected action)",
            "department": "string (Recommended municipal department, e.g., Public Works Department (PWD), Public Health Engineering Department (PHED), Solid Waste Management Division, Municipal Electricity Board, Sewerage & Drainage Division, Traffic Engineering Authority)",
            "resolutionTime": "string (Estimated resolution time, e.g., 12 Hours, 24 Hours, 2 Days, 3 Days, 1 Week, 2 Weeks)",
            "actionPlan": [
              "string (Step 1 of recommended municipal repair plan)",
              "string (Step 2)",
              "string (Step 3)",
              "string (Step 4)"
            ],
            "copilotDetails": {
              "repairTeam": "string (recommended crew type, e.g. Asphalt Pavement Crew Alpha, Emergency Sewerage Response Unit, PHED Hydraulic Repair Team, Electrical Grid Crew Gamma)",
              "costCategory": "Low" | "Medium" | "High" | "Capital Intensive",
              "repairChecklist": [
                "string (Step 1 of technical repair checklist)",
                "string (Step 2)",
                "string (Step 3)"
              ],
              "resourceRequirements": [
                "string (Required tool/material, e.g. 2 tons Hot-Mix Asphalt, safety cones, concrete cutter)",
                "string (Next resource)"
              ],
              "estimatedBudget": "string (Estimated budget, e.g. $450, $1,500)",
              "estimatedCompletionTime": "string (Estimated time to completion, e.g. 12 Hours, 2 Days)",
              "aiRecommendations": "string (1-2 sentence operational recommendation for the dispatcher)",
              "repairStrategy": "string (1-2 sentence technical repair strategy)",
              "escalationSuggestions": "string (1-2 sentence escalation triggers and procedures)"
            },
            "imageAnalysis": {
              "detectedHazards": ["string (choosing from Potholes, Garbage Dumps, Water Leakage, Streetlight Damage, Road Damage, Broken Infrastructure, Others)"],
              "descriptionComparison": "string (A detailed comparison of what is detected in the image vs what the user described)",
              "confidenceScore": 0-100 (integer reflecting visual detection confidence percentage),
              "imageSummary": "string (A brief summary describing the visual contents of the image)",
              "riskAssessment": "string (Visual-based safety risk assessment, highlighting immediate structural/public dangers)"
            }
          }
        `;

        const performGeminiCall = async () => {
          let result;
          if (imageBase64) {
            const matches = imageBase64.match(/^data:(image\/\w+);base64,(.+)$/);
            let mimeType = 'image/jpeg';
            let data = imageBase64;
            
            if (matches) {
              mimeType = matches[1];
              data = matches[2];
            }
            
            const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
            const imageParts = [{
              inlineData: {
                data: data,
                mimeType: mimeType
              }
            }];
            
            result = await model.generateContent([prompt, ...imageParts]);
          } else {
            const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
            result = await model.generateContent(prompt);
          }

          const text = result.response.text();
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
          }
          return JSON.parse(text);
        };

        // Run Gemini call with automatic retry (up to 3 times, 1s delay)
        const geminiAnalysis = await callWithRetry(performGeminiCall, 3, 1000);
        
        console.log('Real Gemini analysis completed successfully.');
        
        // Return structured results matching the exact required schema
        const costCat = geminiAnalysis.copilotDetails?.costCategory || 'Medium';
        const defaultBudget = costCat === 'Low' ? '$250' : costCat === 'High' ? '$4,500' : costCat === 'Capital Intensive' ? '$18,000' : '$1,200';
        
        return {
          isRealGemini: true, // Flag indicating real Gemini analysis
          category: geminiAnalysis.category || categoryInput || 'Others',
          severity: geminiAnalysis.severity || 'Medium',
          priorityScore: geminiAnalysis.priorityScore || 50,
          safetyWarning: geminiAnalysis.safetyWarning || 'Exercise caution in the vicinity of this hazard.',
          executiveSummary: geminiAnalysis.executiveSummary || 'An issue has been reported and logged in our systems.',
          department: geminiAnalysis.department || 'Municipal Administration',
          resolutionTime: geminiAnalysis.resolutionTime || '3 Days',
          actionPlan: geminiAnalysis.actionPlan || [
            'Cordon off the hazardous zone to protect public safety.',
            'Dispatch inspector to assess structural details.',
            'Schedule repair squad to restore normal operations.'
          ],
          copilotDetails: {
            repairTeam: geminiAnalysis.copilotDetails?.repairTeam || 'General Maintenance Squad',
            costCategory: costCat,
            repairChecklist: geminiAnalysis.copilotDetails?.repairChecklist || geminiAnalysis.actionPlan || [],
            resourceRequirements: geminiAnalysis.copilotDetails?.resourceRequirements || [],
            estimatedBudget: geminiAnalysis.copilotDetails?.estimatedBudget || defaultBudget,
            estimatedCompletionTime: geminiAnalysis.copilotDetails?.estimatedCompletionTime || geminiAnalysis.resolutionTime || '3 Days',
            aiRecommendations: geminiAnalysis.copilotDetails?.aiRecommendations || 'Evaluate site conditions and dispatch assigned crew.',
            repairStrategy: geminiAnalysis.copilotDetails?.repairStrategy || 'Execute standard repair checklist.',
            escalationSuggestions: geminiAnalysis.copilotDetails?.escalationSuggestions || 'Escalate if repair backlog exceeds 48 hours.'
          },
          imageAnalysis: geminiAnalysis.imageAnalysis || null
        };

      } catch (err) {
        console.error('Real Gemini API analysis and all retries failed. Falling back to Simulation Mode:', err);
        // Fall through to simulation fallback
      }
    } else {
      console.log('No Gemini API key available. Initializing High-Fidelity Simulation Mode.');
    }
    
    // =========================================================================
    // HIGH-FIDELITY SIMULATION ENGINE (Fallback Mode)
    // =========================================================================
    const textDesc = (description || '').toLowerCase();
    
    let category = categoryInput || 'Others';
    let subcategory = 'General Civic Hazard';
    let severity = 'Medium';
    let priorityScore = 52;
    let department = 'Municipal Administration';
    let resolutionTime = '3 Days';
    
    // Keyword matching
    if (textDesc.includes('pothole') || textDesc.includes('cracked') || textDesc.includes('road hole') || textDesc.includes('pit')) {
      category = 'Pothole';
      subcategory = textDesc.includes('deep') || textDesc.includes('huge') ? 'Deep Asphalt Depression' : 'Surface Pothole';
      severity = textDesc.includes('accident') || textDesc.includes('deep') || textDesc.includes('bike') ? 'High' : 'Medium';
      department = 'Public Works Department (PWD)';
      resolutionTime = severity === 'High' ? '24 Hours' : '3 Days';
    } else if (textDesc.includes('road') || textDesc.includes('caved') || textDesc.includes('asphalt') || textDesc.includes('damaged road')) {
      category = 'Road Damage';
      subcategory = 'Pavement Degradation';
      severity = textDesc.includes('caved') ? 'High' : 'Medium';
      department = 'Public Works Department (PWD)';
      resolutionTime = '5 Days';
    } else if (textDesc.includes('garbage') || textDesc.includes('trash') || textDesc.includes('waste') || textDesc.includes('litter') || textDesc.includes('dump')) {
      const isIllegal = textDesc.includes('illegal') || textDesc.includes('night') || textDesc.includes('truck');
      category = isIllegal ? 'Illegal Waste Dumping' : 'Garbage Dump';
      subcategory = isIllegal ? 'Unauthorized Commercial Waste Disposal' : 'Overflowing Municipal Dumpster';
      severity = textDesc.includes('smell') || textDesc.includes('rot') || textDesc.includes('toxic') ? 'High' : 'Medium';
      department = 'Solid Waste Management Division';
      resolutionTime = '2 Days';
    } else if (textDesc.includes('water') || textDesc.includes('leak') || textDesc.includes('pipe') || textDesc.includes('burst')) {
      category = 'Water Leakage';
      subcategory = textDesc.includes('burst') || textDesc.includes('main') ? 'Main Line Water Burst' : 'Drinking Water Pipe Leak';
      severity = textDesc.includes('flooding') || textDesc.includes('burst') ? 'High' : 'Medium';
      department = 'Public Health Engineering Department (PHED)';
      resolutionTime = '24 Hours';
    } else if (textDesc.includes('streetlight') || textDesc.includes('light') || textDesc.includes('dark') || textDesc.includes('lamp')) {
      category = 'Broken Streetlight';
      subcategory = textDesc.includes('wire') ? 'Exposed Streetlight Wiring' : 'Non-Functional LED Streetlight';
      severity = textDesc.includes('dark') || textDesc.includes('safety') || textDesc.includes('wire') ? 'Medium' : 'Low';
      department = 'Municipal Electricity Board';
      resolutionTime = '48 Hours';
    } else if (textDesc.includes('manhole') || textDesc.includes('open hole') || textDesc.includes('drain cover')) {
      category = 'Open Manhole';
      subcategory = 'Missing Cast Iron Manhole Cover';
      severity = 'Critical';
      department = 'Sewerage & Drainage Division';
      resolutionTime = '12 Hours';
    } else if (textDesc.includes('sewage') || textDesc.includes('drain') || textDesc.includes('overflow') || textDesc.includes('gutter')) {
      category = 'Sewage Overflow';
      subcategory = 'Clogged Sewerage Main Backflow';
      severity = textDesc.includes('street') || textDesc.includes('house') ? 'Critical' : 'High';
      department = 'Sewerage & Drainage Division';
      resolutionTime = '24 Hours';
    } else if (textDesc.includes('flood') || textDesc.includes('waterlogging') || textDesc.includes('rain water')) {
      category = 'Flooding';
      subcategory = 'Storm Water Retention Failure';
      severity = textDesc.includes('car') || textDesc.includes('house') ? 'Critical' : 'High';
      department = 'Sewerage & Drainage Division';
      resolutionTime = '12 Hours';
    } else if (textDesc.includes('park') || textDesc.includes('bench') || textDesc.includes('fence') || textDesc.includes('property') || textDesc.includes('public')) {
      category = 'Damaged Public Property';
      subcategory = 'Vandalized Public Infrastructure';
      severity = 'Low';
      department = 'Parks & Recreation Department';
      resolutionTime = '1 Week';
    } else if (textDesc.includes('signal') || textDesc.includes('traffic light') || textDesc.includes('junction')) {
      category = 'Traffic Signal Damage';
      subcategory = 'Traffic Controller Unit Malfunction';
      severity = 'High';
      department = 'Traffic Engineering & Transit Authority';
      resolutionTime = '24 Hours';
    }

    if (textDesc.includes('urgent') || textDesc.includes('emergency') || textDesc.includes('dangerous') || textDesc.includes('hazard') || textDesc.includes('injury')) {
      if (severity === 'Low') severity = 'Medium';
      else if (severity === 'Medium') severity = 'High';
      else if (severity === 'High') severity = 'Critical';
    }

    if (severity === 'Critical') {
      priorityScore = Math.floor(Math.random() * 15) + 85;
      resolutionTime = '12 Hours';
    } else if (severity === 'High') {
      priorityScore = Math.floor(Math.random() * 20) + 65;
      resolutionTime = '24 Hours';
    } else if (severity === 'Medium') {
      priorityScore = Math.floor(Math.random() * 20) + 45;
      resolutionTime = '3 Days';
    } else {
      priorityScore = Math.floor(Math.random() * 25) + 15;
      resolutionTime = '1 Week';
    }

    let safetyWarning = '';
    if (category === 'Pothole' || category === 'Road Damage') {
      safetyWarning = `* **Maintain Distance**: Drive slowly and avoid swerving suddenly, which can cause multi-vehicle collisions.\n* **Cyclist Warning**: Two-wheelers should exercise extreme caution, especially at night or during rainfall.\n* **Pedestrian Vigilance**: Avoid walking near the roadside edge where passing cars might splash debris.`;
    } else if (category === 'Garbage Dump' || category === 'Illegal Waste Dumping') {
      safetyWarning = `* **Health Precautions**: Avoid direct contact with waste pile; report any toxic chemical smell immediately.\n* **Stray Animals**: Keep children away due to high concentration of stray dogs, cows, or vectors like mosquitoes.\n* **Fire Hazard**: Do not discard lit cigarettes or matches near the dump.`;
    } else if (category === 'Water Leakage') {
      safetyWarning = `* **Slippery Surface**: Pedestrians and vehicles should decelerate when traversing the wet zone.\n* **Avoid Contamination**: If the leak is near drinking pipelines, boil water before consumption.`;
    } else if (category === 'Broken Streetlight') {
      safetyWarning = `* **Personal Safety**: Avoid walking alone in the unlit area after dusk. Carry a pocket flashlight.\n* **Home Security**: Residents nearby should ensure exterior boundary lights are active.`;
    } else if (category === 'Open Manhole' || category === 'Sewage Overflow' || category === 'Flooding') {
      safetyWarning = `* **CRITICAL SAFETY ALERT**: DO NOT attempt to wade or drive through flooded areas or near the open manhole.\n* **Keep Kids Safe**: Keep children and pets indoors. A submerged open manhole is a highly lethal drowning hazard.\n* **Sanitize**: Wash hands thoroughly if exposed to sewer water to avoid severe gastrointestinal pathogens.`;
    } else {
      safetyWarning = `* **Caution**: Stay clear of the hazard area.\n* **Report Changes**: If the hazard expands, submit an updated report.`;
    }

    const executiveSummary = `An active ${category.toLowerCase()} (${subcategory}) has been reported at this location. The ${department} has been notified and is planning repairs. Please exercise caution.`;
    const authoritySummary = `Civic alert: ${category} detected. Hazard scale is ${severity} representing an active infrastructure risk. Recommending dispatch of specialized crews.`;

    let actionPlan = [];
    let repairTeam = 'General Maintenance Squad';
    let costCategory = 'Medium';

    if (category === 'Pothole' || category === 'Road Damage') {
      actionPlan = [
        'Secure the perimeter with reflective traffic cones and safety signs.',
        'Excavate the damaged asphalt area to sound base layers and clean out debris.',
        'Apply asphalt primer/tack coat and fill with hot-mix asphalt aggregate.',
        'Compact the asphalt using a vibratory roller and seal edges to prevent water ingress.'
      ];
      repairTeam = 'Asphalt Pavement Crew Alpha';
      costCategory = severity === 'Critical' ? 'High' : 'Medium';
    } else if (category === 'Garbage Dump' || category === 'Illegal Waste Dumping') {
      actionPlan = [
        'Deploy heavy loader and dump trucks to excavate and remove accumulated waste.',
        'Apply sanitizing and deodorizing agents across the cleared ground.',
        'Install "No Littering - CCTV Monitored" warning signage.',
        'Establish routine patrol route checks to deter future illegal dumping.'
      ];
      repairTeam = 'Solid Waste Heavy Dispatch';
      costCategory = 'Medium';
    } else if (category === 'Water Leakage') {
      actionPlan = [
        'Isolate local grid valves to stop water flow and depressurize pipeline.',
        'Excavate water channel to expose the ruptured section of pipe.',
        'Cut away damaged pipe segment and install high-pressure sleeve coupling.',
        'Flush water line, test water pressure, backfill excavation, and repave surface.'
      ];
      repairTeam = 'PHED Hydraulic Repair Team';
      costCategory = 'High';
    } else if (category === 'Broken Streetlight') {
      actionPlan = [
        'Deploy bucket truck to access the lighting fixture safely.',
        'Inspect electrical junction box and test line voltage for wiring faults.',
        'Replace burned-out bulb/driver with high-efficiency smart LED fixture.',
        'Verify photocell sensor functionality and log repair in street grid registry.'
      ];
      repairTeam = 'Electrical Grid Crew Gamma';
      costCategory = 'Low';
    } else if (category === 'Open Manhole') {
      actionPlan = [
        'EMERGENCY: Place high-visibility safety barricades over the open manhole immediately.',
        'Measure manhole frame dimensions to dispatch exact fit replacement.',
        'Install reinforced heavy-duty cast iron cover with security locking bolts.',
        'Inspect concrete collar surrounding frame and repair cracks to prevent shifting.'
      ];
      repairTeam = 'Emergency Sewerage Response Unit';
      costCategory = 'Low';
    } else if (category === 'Sewage Overflow' || category === 'Flooding') {
      actionPlan = [
        'Deploy high-capacity vacuum sucker trucks to clear standing wastewater.',
        'Run mechanical drain-clearing auger / high-pressure jetting to clear blockages.',
        'Conduct CCTV pipe inspection to locate structural collapses or root intrusions.',
        'Sanitize affected streets with chemical disinfectants to prevent disease outbreak.'
      ];
      repairTeam = 'Sewerage Jetting & Sanitation Squad';
      costCategory = 'High';
    } else {
      actionPlan = [
        'Dispatch inspector to assess structural hazard details.',
        'Cordon off the hazardous zone to protect public safety.',
        'Draft engineering and cost breakdown estimates.',
        'Schedule repair crew and restore normal civic operations.'
      ];
    }

    let imageAnalysis = null;
    if (imageBase64) {
      let detected = [category];
      if (category === 'Pothole' || category === 'Road Damage') {
        detected = ['Potholes', 'Road Damage', 'Broken Infrastructure'];
      } else if (category === 'Garbage Dump' || category === 'Illegal Waste Dumping') {
        detected = ['Garbage Dumps', 'Broken Infrastructure'];
      } else if (category === 'Water Leakage' || category === 'Sewage Overflow' || category === 'Flooding') {
        detected = ['Water Leakage', 'Broken Infrastructure'];
      } else if (category === 'Broken Streetlight' || category === 'Traffic Signal Damage') {
        detected = ['Streetlight Damage', 'Broken Infrastructure'];
      }

      imageAnalysis = {
        detectedHazards: detected,
        descriptionComparison: `The uploaded image has been analyzed by the AI visual engine. The visual evidence strongly correlates with the user's description of a ${category.toLowerCase()} hazard in this locality, indicating a confirmed public safety concern.`,
        confidenceScore: Math.floor(Math.random() * 12) + 86, // 86% - 97%
        imageSummary: `High-resolution visual telemetry showing localized ${category.toLowerCase()} hazard in close proximity to the roadway.`,
        riskAssessment: `Visual inspection indicates active public safety exposure. High risk of localized structural damage or accidents. Recommend immediate containment.`
      };
    }

    // Setup high-fidelity simulated values for the new Officer Assistant fields based on category
    let repairChecklist = actionPlan;
    let resourceRequirements = ['Safety vests', 'Perimeter tape', 'Standard dispatch truck'];
    let estimatedBudget = costCategory === 'Low' ? '$250' : costCategory === 'High' ? '$4,500' : costCategory === 'Capital Intensive' ? '$18,000' : '$1,200';
    let estimatedCompletionTime = resolutionTime;
    let aiRecommendations = 'Incident registered and awaiting review. Assign team and execute site safety inspection.';
    let repairStrategy = 'Diagnostic inspection and standard containment.';
    let escalationSuggestions = 'Escalate if backlog remains pending for more than 24 hours.';

    if (category === 'Pothole' || category === 'Road Damage') {
      repairChecklist = [
        'Secure the perimeter with reflective traffic cones and safety signs.',
        'Excavate the damaged asphalt area to sound base layers and clean out debris.',
        'Apply hot tack coat binder and pour hot-mix asphalt aggregate.',
        'Compact the asphalt using a vibratory roller and seal edges to prevent water ingress.'
      ];
      resourceRequirements = ['1.5 tons Hot-Mix Asphalt', 'Asphalt Tack Coat binder', 'Vibratory Roller Compactor', 'Safety Cones & Signs'];
      estimatedBudget = severity === 'Critical' ? '$2,800' : severity === 'High' ? '$1,800' : '$850';
      estimatedCompletionTime = severity === 'Critical' ? '12 Hours' : severity === 'High' ? '24 Hours' : '2 Days';
      aiRecommendations = 'Schedule asphalt patching during off-peak hours (10 PM - 5 AM) to minimize commuter delays on this roadway.';
      repairStrategy = 'Standard cut-and-patch procedure. Excavate boundaries to sound pavement, fill, and roll.';
      escalationSuggestions = 'If sub-base water damage is detected, escalate to drainage engineering division immediately.';
    } else if (category === 'Garbage Dump' || category === 'Illegal Waste Dumping') {
      repairChecklist = [
        'Cordon off dumping site and check for hazardous materials.',
        'Deploy loader and dump trucks to clear waste pile.',
        'Sanitize and deodorize the cleared ground with chemical spray.',
        'Install "No Littering" warning signage and CCTV camera monitors.'
      ];
      resourceRequirements = ['Front-end Loader', '2x 10-ton Dump Trucks', 'Sanitizing Disinfectant Spray', 'Litter Warning Signage'];
      estimatedBudget = '$1,100';
      estimatedCompletionTime = '24 Hours';
      aiRecommendations = 'Coordinate with Solid Waste Division for regular bi-weekly collections to prevent re-dumping.';
      repairStrategy = 'Mechanical clearing, sanitization, and deterrence installation.';
      escalationSuggestions = 'If hazardous or medical waste is found, escalate to Environmental Safety Board immediately.';
    } else if (category === 'Water Leakage' || category === 'Sewage Overflow' || category === 'Flooding') {
      repairChecklist = [
        'Isolate local grid valves to stop water flow.',
        'Excavate water channel to expose the pipe leak.',
        'Cut and remove the damaged pipe segment.',
        'Install high-pressure coupling sleeve and test pressure.',
        'Backfill excavation and repave surface.'
      ];
      resourceRequirements = ['High-pressure Coupling Sleeve', 'Excavator / Backhoe', 'Replacement Pipe Segment', 'Sump Pump'];
      estimatedBudget = severity === 'Critical' ? '$5,500' : '$2,400';
      estimatedCompletionTime = severity === 'Critical' ? '12 Hours' : '24 Hours';
      aiRecommendations = 'Notify local residents of temporary water shut-off during repair hours.';
      repairStrategy = 'Pipeline isolation, structural coupling replacement, and pressure testing.';
      escalationSuggestions = 'If pressure drop persists after coupling installation, escalate to PHED Engineering Division.';
    } else if (category === 'Broken Streetlight' || category === 'Traffic Signal Damage') {
      repairChecklist = [
        'Position bucket truck safely below lighting fixture.',
        'Inspect electrical junction box and test line voltage.',
        'Replace burned-out bulb/driver with high-efficiency smart LED fixture.',
        'Verify photocell sensor and log completion in street grid.'
      ];
      resourceRequirements = ['Smart LED Lighting Fixture', 'Bucket Truck', 'Electrical Testing Kit', 'Replacement Fuses'];
      estimatedBudget = '$350';
      estimatedCompletionTime = '24 Hours';
      aiRecommendations = 'Execute repair during daylight hours to ensure crew safety.';
      repairStrategy = 'Electrical diagnostic and component-level fixture replacement.';
      escalationSuggestions = 'If grid-level wiring short is detected, escalate to State Electricity Board.';
    }

    return {
      isRealGemini: false, // Flag indicating simulation mode
      category,
      severity,
      priorityScore,
      safetyWarning,
      executiveSummary,
      department,
      resolutionTime: estimatedCompletionTime,
      actionPlan: repairChecklist,
      copilotDetails: {
        repairTeam,
        costCategory,
        repairChecklist,
        resourceRequirements,
        estimatedBudget,
        estimatedCompletionTime,
        aiRecommendations,
        repairStrategy,
        escalationSuggestions,
        resolutionEstimate: estimatedCompletionTime
      },
      imageAnalysis
    };
  },

  /**
   * Compares a draft incident submission against existing reports
   * to determine if it is a duplicate using Gemini API.
   * Filters by spatial proximity first, then uses Gemini for semantic/visual analysis.
   * Falls back to a local heuristic check if Gemini is offline or unavailable.
   */
  async checkDuplicates(draftIncident, existingIncidents, customApiKey) {
    if (!existingIncidents || existingIncidents.length === 0) {
      return { isDuplicate: false, similarityScore: 0, duplicateIncident: null };
    }

    const { latitude, longitude, category, description, imageUrl } = draftIncident;
    
    // 1. Spatial Filtering: Only compare with active incidents within 300 meters
    const nearbyActive = existingIncidents.filter(inc => {
      if (inc.status === 'Resolved') return false;
      const dist = calculateDistance(latitude, longitude, inc.lat, inc.lng);
      return dist <= 300; // 300 meters
    });

    if (nearbyActive.length === 0) {
      console.log('[Duplicate Agent] No active incidents found within 300m. Draft is unique.');
      return { isDuplicate: false, similarityScore: 0, duplicateIncident: null };
    }

    console.log(`[Duplicate Agent] Found ${nearbyActive.length} active incidents within 300m. Running AI duplicate checks...`);

    // 2. Try Gemini-powered Intelligent Duplicate Detection
    const apiKey = customApiKey || process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

        // Format nearby incidents for semantic comparison
        const nearbyListString = nearbyActive.map(inc => {
          return `
- Incident ID: ${inc.id}
  Category: ${inc.category}
  Description: ${inc.description}
  Address: ${inc.address}
  Severity: ${inc.severity}
  AI Visual Summary: ${inc.imageAnalysis?.imageSummary || 'No visual summary available'}
`;
        }).join('\n');

        const prompt = `
          You are the AI Smart City Duplicate Detection Agent for "Community Hero AI".
          Your task is to analyze a new citizen report and determine if it is a duplicate of an existing active hazard reported in the immediate vicinity.
          
          New Report Details:
          - Selected Category: "${category}"
          - Description: "${description}"
          - Coordinates: Latitude ${latitude.toFixed(5)}, Longitude ${longitude.toFixed(5)}
          
          Here is the list of nearby active incidents (within 300 meters):
          ${nearbyListString}
          
          Analyze the details and determine if the new report describes the same physical hazard, incident, or public threat that is already active.
          Consider:
          1. Category alignment: Are the categories identical or closely related? (e.g., "Pothole" and "Road Damage" are related; "Water Leakage", "Sewage Overflow", and "Flooding" are related).
          2. Description alignment: Do the descriptions represent the same issue at the same spot?
          3. Visual alignment: If the citizen attached an image to this draft report, compare the visual evidence against the descriptions and visual summaries of the nearby incidents.
          
          Determine if the new report is a duplicate of any nearby incident.
          You MUST respond with a JSON object strictly matching the following schema. Do NOT include any markdown or code fences like \`\`\`json. Return only raw JSON.
          
          Schema:
          {
            "isDuplicate": boolean,
            "duplicateIncidentId": "string (The ID of the matching duplicate incident, or null if not a duplicate)",
            "similarityScore": 0-100 (integer reflecting similarity percentage, where 80+ indicates a duplicate),
            "reason": "string (A brief 1-sentence reason explaining the comparison)"
          }
        `;

        let result;
        if (imageUrl) {
          const matches = imageUrl.match(/^data:(image\/\w+);base64,(.+)$/);
          let mimeType = 'image/jpeg';
          let data = imageUrl;
          
          if (matches) {
            mimeType = matches[1];
            data = matches[2];
          }
          
          const imageParts = [{
            inlineData: {
              data: data,
              mimeType: mimeType
            }
          }];
          
          result = await model.generateContent([prompt, ...imageParts]);
        } else {
          result = await model.generateContent(prompt);
        }

        const text = result.response.text();
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const geminiResult = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(text);

        if (geminiResult && geminiResult.isDuplicate && geminiResult.duplicateIncidentId) {
          const duplicateObj = nearbyActive.find(inc => inc.id === geminiResult.duplicateIncidentId);
          if (duplicateObj) {
            console.log(`[Gemini Duplicate Agent] Duplicate match detected: ${geminiResult.similarityScore}% similarity with ${duplicateObj.id}`);
            return {
              isDuplicate: true,
              similarityScore: geminiResult.similarityScore || 85,
              duplicateIncident: duplicateObj,
              reason: geminiResult.reason || 'AI detected a duplicate active report.'
            };
          }
        }
        
        console.log('[Gemini Duplicate Agent] AI verified this draft report is unique in this area.');
        return { isDuplicate: false, similarityScore: 0, duplicateIncident: null };

      } catch (err) {
        console.error('[Gemini Duplicate Agent] Gemini duplicate analysis failed. Falling back to Heuristics:', err);
        // Fall through to heuristic backup check
      }
    }

    // 3. Heuristic Backup Check (If Gemini is offline or API key is missing)
    console.log('[Duplicate Agent] Running Heuristic duplicate check...');
    let highestScore = 0;
    let matchingIncident = null;

    for (const incident of nearbyActive) {
      const distance = calculateDistance(latitude, longitude, incident.lat, incident.lng);
      
      const categoryMatch = incident.category === category;
      const textSimilarity = calculateTextSimilarity(description, incident.description);

      let score = 0;

      // Distance score (Max 50 points)
      if (distance < 30) {
        score += 50;
      } else if (distance < 100) {
        score += 35;
      } else if (distance < 200) {
        score += 20;
      } else {
        score += 5;
      }

      // Category score (Max 30 points)
      if (categoryMatch) {
        score += 30;
      }

      // Description text similarity score (Max 20 points)
      if (textSimilarity > 0.5) {
        score += 20;
      } else if (textSimilarity > 0.2) {
        score += 10;
      }

      // Exact category match + close proximity booster
      if (categoryMatch && distance < 50) {
        score = Math.max(score, 88);
      }

      score = Math.min(score, 99);

      if (score > highestScore) {
        highestScore = score;
        matchingIncident = incident;
      }
    }

    const isDuplicate = highestScore >= 80;

    return {
      isDuplicate,
      similarityScore: Math.round(highestScore),
      duplicateIncident: matchingIncident
    };
  },

  /**
   * Upgraded AI Officer Assistant: Regenerates recommendations when status changes.
   * Leverages Gemini or falls back to a high-fidelity simulation.
   */
  async regenerateOfficerRecommendations(incident, newStatus, customApiKey) {
    const apiKey = customApiKey || process.env.GEMINI_API_KEY;
    
    if (apiKey) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        
        const prompt = `
          You are the AI Officer Assistant for the "Community Hero AI" smart city platform.
          An incident has transitioned to a new status: "${newStatus}".
          
          Incident Details:
          - ID: ${incident.id}
          - Category: ${incident.category}
          - Description: ${incident.description}
          - Severity: ${incident.severity}
          - Department: ${incident.department}
          
          Based on this status transition, regenerate the following dispatcher and dispatch crew recommendations:
          1. AI Recommendations: Tailored advice for the city dispatcher/officer for this specific status ("${newStatus}").
          2. Repair Strategy: The technical strategy and steps appropriate for the current phase.
          3. Escalation Suggestions: Triggers and procedures for escalation if issues arise at this phase.
          4. Repair Checklist: An updated, step-by-step checklist matching this status.
          5. Resource Requirements: Updated tools and personnel required for this phase.
          6. Estimated Budget: Re-evaluated budget estimate.
          7. Estimated Completion Time: Re-evaluated time to completion from this point.
          
          You MUST respond with a JSON object strictly matching the following schema. Do NOT include any markdown or code fences. Return only raw JSON.
          
          Schema:
          {
            "aiRecommendations": "string",
            "repairStrategy": "string",
            "escalationSuggestions": "string",
            "repairChecklist": ["string"],
            "resourceRequirements": ["string"],
            "estimatedBudget": "string",
            "estimatedCompletionTime": "string"
          }
        `;
        
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const regenerated = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(text);
        
        return {
          repairChecklist: regenerated.repairChecklist || incident.copilotDetails?.repairChecklist || [],
          resourceRequirements: regenerated.resourceRequirements || incident.copilotDetails?.resourceRequirements || [],
          estimatedBudget: regenerated.estimatedBudget || incident.copilotDetails?.estimatedBudget || '$1,200',
          estimatedCompletionTime: regenerated.estimatedCompletionTime || incident.copilotDetails?.estimatedCompletionTime || '3 Days',
          aiRecommendations: regenerated.aiRecommendations || '',
          repairStrategy: regenerated.repairStrategy || '',
          escalationSuggestions: regenerated.escalationSuggestions || '',
          repairTeam: incident.copilotDetails?.repairTeam || 'General Maintenance Squad',
          costCategory: incident.copilotDetails?.costCategory || 'Medium',
          resolutionEstimate: regenerated.estimatedCompletionTime || incident.copilotDetails?.resolutionEstimate || '3 Days'
        };
      } catch (err) {
        console.error('[AI Engine] Failed to regenerate recommendations using Gemini. Falling back to Simulation:', err);
        // Fall through to simulation
      }
    }
    
    // =========================================================================
    // HIGH-FIDELITY SIMULATED RECOMMENDATIONS REGENERATION
    // =========================================================================
    console.log(`[AI Engine] Regenerating simulated recommendations for status: ${newStatus}...`);
    
    const costCat = incident.copilotDetails?.costCategory || 'Medium';
    let budget = incident.copilotDetails?.estimatedBudget || '$1,200';
    let completionTime = incident.copilotDetails?.estimatedCompletionTime || '3 Days';
    let recommendations = '';
    let strategy = '';
    let escalations = '';
    let checklist = incident.copilotDetails?.repairChecklist || [];
    let resources = incident.copilotDetails?.resourceRequirements || [];
    
    if (newStatus === 'Under Investigation') {
      recommendations = `DISPATCH ADVISORY: Send an inspector immediately to verify the site coordinates and evaluate sub-surface structural integrity. Ensure safety markers are intact.`;
      strategy = `Initial physical inspection and testing. Measure exact dimensions of the hazard and inspect for secondary risks (e.g. gas lines or structural cracking).`;
      escalations = `If immediate public danger or gas/water main rupture is verified during inspection, escalate to EMERGENCY DISPATCH within 30 minutes.`;
      completionTime = '12 Hours (Investigation phase)';
    } else if (newStatus === 'Action Scheduled') {
      recommendations = `DISPATCH ADVISORY: Repair crew has been scheduled. Notify local residents and commuter networks of potential lane closures. Verify tool and crew availability.`;
      strategy = `Deployment and execution phase. Erect physical barricades, perform standard repair procedure (excavate, patch, clear, sanitize), and test load tolerance.`;
      escalations = `If weather conditions degrade or crew is delayed by more than 4 hours, escalate to the Division Scheduler to re-route secondary backup crews.`;
      completionTime = '24-48 Hours (Scheduled execution)';
    } else if (newStatus === 'Resolved') {
      recommendations = `DISPATCH ADVISORY: Repair complete. Dispatch supervisor to sign off on material quality, remove all barricades, and log the closure in the smart city registry.`;
      strategy = `Quality assurance and closure phase. Clear site of all construction debris, perform water/load flow testing, and take verification photos.`;
      escalations = `If the patch fails load testing or displays cracking within 48 hours, escalate to the Contractor Audit Board for warranty repair invocation.`;
      completionTime = 'Completed';
      budget = '$0 (Cost finalized and locked)';
    } else { // Pending
      recommendations = `DISPATCH ADVISORY: Incident logged and awaiting officer review. Review citizen photos and AI priority scoring to assign the appropriate repair crew.`;
      strategy = `Pre-dispatch queueing. Evaluate resource availability across local municipal maintenance yards and determine cost categories.`;
      escalations = `If incident priority score is >85 (Critical) and remains unassigned for more than 2 hours, escalate to the Chief Dispatcher.`;
      completionTime = incident.copilotDetails?.estimatedCompletionTime || '3 Days';
    }
    
    return {
      repairChecklist: checklist.length > 0 ? checklist : ['1. Dispatch crew to site.', '2. Secure perimeter.', '3. Execute repairs.', '4. Sign off.'],
      resourceRequirements: resources.length > 0 ? resources : ['Safety vests', 'Cones', 'Standard repair truck'],
      estimatedBudget: budget,
      estimatedCompletionTime: completionTime,
      aiRecommendations: recommendations,
      repairStrategy: strategy,
      escalationSuggestions: escalations,
      repairTeam: incident.copilotDetails?.repairTeam || 'General Maintenance Squad',
      costCategory: costCat,
      resolutionEstimate: completionTime
    };
  },

  /**
   * AI Civic Forecast Engine & Hotspot Cluster Generator.
   * Computes multi-dimensional risk indices (Severity, Priority, Frequency) and generates Gemini summaries.
   */
  async getForecasts(incidents, customApiKey) {
    if (!incidents || incidents.length === 0) {
      return {
        hotspots: [],
        categoryForecasts: {
          potholes: { score: 10, riskLevel: 'Low', trend: 'Stable', recommendation: 'No reports filed.' },
          waterlogging: { score: 10, riskLevel: 'Low', trend: 'Stable', recommendation: 'No reports filed.' },
          garbage: { score: 10, riskLevel: 'Low', trend: 'Stable', recommendation: 'No reports filed.' },
          streetlights: { score: 10, riskLevel: 'Low', trend: 'Stable', recommendation: 'No reports filed.' }
        }
      };
    }

    const areaGroups = {};
    incidents.forEach(inc => {
      const areaName = extractAreaName(inc.address, inc.lat, inc.lng);
      if (!areaGroups[areaName]) {
        areaGroups[areaName] = [];
      }
      areaGroups[areaName].push(inc);
    });

    const hotspotsList = Object.keys(areaGroups).map(areaName => {
      const areaIncidents = areaGroups[areaName];
      let activeCount = 0;
      let resolvedCount = 0;
      let activeWeightSum = 0;
      
      const categoriesCount = {};

      areaIncidents.forEach(inc => {
        if (inc.status === 'Resolved') {
          resolvedCount++;
        } else {
          activeCount++;
          // 1. Severity Weight
          let sevWeight = 10;
          if (inc.severity === 'Critical') sevWeight = 35;
          else if (inc.severity === 'High') sevWeight = 22;
          else if (inc.severity === 'Medium') sevWeight = 12;
          else if (inc.severity === 'Low') sevWeight = 5;
          
          // 2. Priority Weight Scaling
          const priorityScale = (inc.priorityScore || 50) / 100;
          
          // Weighted score contribution
          activeWeightSum += (sevWeight * (0.5 + priorityScale));
        }

        categoriesCount[inc.category] = (categoriesCount[inc.category] || 0) + 1;
      });

      // 3. Incident Frequency Factor (Volume scaling)
      const frequencyFactor = activeCount * 7.5;
      
      const rawScore = activeWeightSum + frequencyFactor;
      const riskScore = Math.min(100, Math.max(activeCount > 0 ? 15 : 0, Math.round(rawScore)));

      let primaryThreat = 'None';
      let maxActiveCategoryCount = 0;
      
      areaIncidents.forEach(inc => {
        if (inc.status !== 'Resolved') {
          const cat = inc.category;
          const count = areaIncidents.filter(i => i.category === cat && i.status !== 'Resolved').length;
          if (count > maxActiveCategoryCount) {
            maxActiveCategoryCount = count;
            primaryThreat = cat;
          }
        }
      });

      // Hotspot classification
      let hotspotType = 'Low Risk';
      if (riskScore >= 75) {
        hotspotType = 'Critical Cluster';
      } else if (riskScore >= 50) {
        hotspotType = 'High Risk Zone';
      } else if (riskScore >= 25) {
        hotspotType = 'Emerging Hotspot';
      }

      return {
        areaName,
        riskScore,
        hotspotType,
        activeIncidentsCount: activeCount,
        resolvedIncidentsCount: resolvedCount,
        primaryThreat,
        incidents: areaIncidents
      };
    });

    // We filter for active hotspots (those with riskScore > 0 and active incidents)
    const sortedHotspots = hotspotsList
      .filter(h => h.riskScore > 0 && h.activeIncidentsCount > 0)
      .sort((a, b) => b.riskScore - a.riskScore);

    // Call Gemini to generate summaries if API key is present
    const apiKey = customApiKey || process.env.GEMINI_API_KEY;
    let geminiSummaries = {};
    
    if (apiKey && sortedHotspots.length > 0) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        
        const hotspotsForAI = sortedHotspots.slice(0, 5).map(h => ({
          areaName: h.areaName,
          riskScore: h.riskScore,
          hotspotType: h.hotspotType,
          activeIncidentsCount: h.activeIncidentsCount,
          primaryThreat: h.primaryThreat,
          incidentHighlights: h.incidents
            .filter(i => i.status !== 'Resolved')
            .slice(0, 3)
            .map(i => i.description)
        }));
        
        const prompt = `
          You are the Smart City AI Planner for "Community Hero AI".
          Analyze the following civic hotspot clusters in the city:
          
          ${JSON.stringify(hotspotsForAI)}
          
          For each hotspot, generate a highly professional, 1-2 sentence tactical risk summary and operational dispatch recommendation.
          Explain the immediate threat posed by the cluster and suggest the exact crew or resource to deploy.
          
          You MUST respond with a JSON object containing a map where the keys are the exact area names and the values are the generated summaries. Do NOT include any markdown or code blocks. Return only raw JSON.
          
          Response Format:
          {
            "Shastri Nagar": "summary here...",
            "Ratanada": "summary here..."
          }
        `;
        
        const result = await model.generateContent(prompt);
        const text = result.response.text();
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        geminiSummaries = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(text);
        console.log('[AI Engine] Successfully generated Gemini summaries for hotspots.');
      } catch (err) {
        console.error('[AI Engine] Failed to generate Gemini hotspot summaries:', err);
      }
    }

    // Populate summaries
    sortedHotspots.forEach(h => {
      h.aiSummary = geminiSummaries[h.areaName] || generateSimulatedHotspotSummary(h.areaName, h.primaryThreat, h.activeIncidentsCount, h.riskScore);
    });

    const categoryForecasts = {
      potholes: calculateCategoryRisk(incidents, ['Pothole', 'Road Damage'], 'Potholes'),
      waterlogging: calculateCategoryRisk(incidents, ['Water Leakage', 'Sewage Overflow', 'Flooding'], 'Waterlogging'),
      garbage: calculateCategoryRisk(incidents, ['Garbage Dump', 'Illegal Waste Dumping'], 'Garbage'),
      streetlights: calculateCategoryRisk(incidents, ['Broken Streetlight', 'Traffic Signal Damage'], 'Streetlights')
    };

    return {
      hotspots: sortedHotspots,
      categoryForecasts
    };
  }
};

/**
 * Helper to generate simulated hotspot summaries when AI is unavailable.
 */
function generateSimulatedHotspotSummary(area, threat, count, score) {
  const urgency = score > 70 ? 'URGENT' : 'Routine';
  return `${urgency}: Area ${area} is currently facing a cluster of ${count} active incidents primarily involving ${threat}. We recommend immediate deployment of specialized repair crews to mitigate structural risks and restore public access.`;
}

module.exports = aiService;
