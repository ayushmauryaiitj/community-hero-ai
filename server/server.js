const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const dbService = require('./services/dbService');
const aiService = require('./services/aiService');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Enable CORS so the Vite frontend can communicate with the backend
app.use(cors());

// Increase body parser limits to support base64 image uploads in JSON
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// =========================================================================
// API ENDPOINTS
// =========================================================================

/**
 * GET /api/incidents
 * Retrieves all reported incidents.
 */
app.get('/api/incidents', async (req, res) => {
  try {
    const incidents = await dbService.getIncidents();
    res.json(incidents);
  } catch (err) {
    console.error('Failed to retrieve incidents:', err);
    res.status(500).json({ error: 'Failed to retrieve incidents database records' });
  }
});

/**
 * GET /api/incidents/:id
 * Retrieves a single incident by its ID.
 */
app.get('/api/incidents/:id', async (req, res) => {
  try {
    const incident = await dbService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }
    res.json(incident);
  } catch (err) {
    console.error(`Failed to retrieve incident ${req.params.id}:`, err);
    res.status(500).json({ error: 'Failed to retrieve incident details' });
  }
});

/**
 * POST /api/incidents/duplicate-check
 * Checks if a draft incident is a potential duplicate of an existing active incident.
 */
app.post('/api/incidents/duplicate-check', async (req, res) => {
  try {
    const { category, description, latitude, longitude } = req.body;
    
    if (!category || !latitude || !longitude) {
      return res.status(400).json({ error: 'Missing required fields: category, latitude, longitude' });
    }

    const activeIncidents = await dbService.getIncidents();
    const checkResult = await aiService.checkDuplicates(
      { category, description, latitude, longitude },
      activeIncidents
    );

    res.json(checkResult);
  } catch (err) {
    console.error('Duplicate check failed:', err);
    res.status(500).json({ error: 'Failed to run duplicate detection' });
  }
});

/**
 * POST /api/incidents
 * Submits a new citizen report.
 * Automatically runs AI analysis and duplicate detection.
 */
app.post('/api/incidents', async (req, res) => {
  const requestId = 'REQ-' + Math.floor(Math.random() * 10000);
  console.log(`\n=== [${requestId}] INCOMING INCIDENT SUBMISSION ===`);
  console.log(`[Request] Payload:`, {
    category: req.body.category,
    description: req.body.description ? `${req.body.description.substring(0, 60)}...` : 'None',
    hasImage: !!req.body.imageUrl,
    latitude: req.body.latitude,
    longitude: req.body.longitude,
    address: req.body.address
  });

  try {
    const {
      category,
      description,
      imageUrl,
      latitude,
      longitude,
      address,
      forceCreate // If true, bypasses duplicate check interception
    } = req.body;

    const customApiKey = req.headers['x-gemini-key'];

    if (!category || !latitude || !longitude) {
      console.warn(`[Request] Validation failed: missing category, latitude, or longitude`);
      return res.status(400).json({ error: 'Missing required fields: category, latitude, longitude' });
    }

    // 1. Check for duplicates first, unless forceCreate is active
    console.log(`[Duplicate Agent] Running duplicate check against active incidents...`);
    const existingIncidents = await dbService.getIncidents();
    if (!forceCreate) {
      const duplicateCheck = await aiService.checkDuplicates(
        { category, description, latitude, longitude, imageUrl },
        existingIncidents,
        customApiKey
      );

      if (duplicateCheck.isDuplicate) {
        console.log(`[Duplicate Agent] Intercepted duplicate: ${duplicateCheck.similarityScore}% similarity with ${duplicateCheck.duplicateIncident.id}`);
        return res.status(200).json({
          isDuplicate: true,
          similarityScore: duplicateCheck.similarityScore,
          duplicateIncident: duplicateCheck.duplicateIncident,
          message: 'Possible Existing Incident Found'
        });
      }
    }
    console.log(`[Duplicate Agent] No duplicate matches found. Proceeding with creation.`);

    // 2. DATABASE WRITE HAPPENS FIRST (With Placeholders)
    const timestamp = new Date().toISOString();
    const incidentId = 'INC-' + Math.floor(Math.random() * 900000 + 100000); // e.g. INC-472910

    const initialIncident = {
      id: incidentId,
      category: category,
      description: description || '',
      imageUrl: imageUrl || '',
      status: 'Pending',
      latitude,
      longitude,
      address: address || `Zone ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
      upvotes: 0,
      verifications: 0,
      timestamp,
      severity: 'Medium',
      priorityScore: 50,
      riskLevel: 'Moderate',
      department: 'Pending AI Assignment',
      safetyRecommendations: '* **AI Analysis Pending**: Our smart city AI agent is currently analyzing this hazard. Please stand by.',
      citizenSummary: 'Awaiting AI Analysis... Your report has been logged and secured in the city database.',
      authoritySummary: 'AI Analysis Pending. Dispatch queue initialized.',
      actionPlan: ['1. Awaiting AI compilation of municipal repair plan...'],
      copilotDetails: {
        repairTeam: 'Pending Team Assignment',
        costCategory: 'Medium',
        resolutionEstimate: 'Awaiting AI...'
      },
      votedUsers: [],
      isRealGemini: false,
      imageAnalysis: null
    };

    console.log(`[DB Write] Writing initial incident report ${incidentId} to SQLite...`);
    const savedIncident = await dbService.createIncident(initialIncident);
    console.log(`[DB Write] SQLite database write completed successfully for ${incidentId}.`);

    // 3. GENERATE AI ANALYSIS IN REAL-TIME
    console.log(`[AI Engine] Launching real-time Gemini API analysis for incident ${incidentId}...`);
    
    let aiAnalysis = null;
    let analysisError = null;

    try {
      aiAnalysis = await aiService.analyzeReport(
        description, 
        imageUrl, 
        customApiKey,
        category,
        address,
        latitude,
        longitude
      );
      console.log(`[AI Engine] AI analysis completed for incident ${incidentId}. Mode: ${aiAnalysis.isRealGemini ? 'LIVE GEMINI' : 'SIMULATION FALLBACK'}`);
    } catch (err) {
      console.error(`[AI Engine] Critical AI analysis failure for incident ${incidentId}:`, err);
      analysisError = err;
    }

    // 4. UPDATE INCIDENT RECORD WITH RESULTS
    let finalIncident = savedIncident;
    if (aiAnalysis) {
      const updates = {
        category: aiAnalysis.category || category,
        severity: aiAnalysis.severity || 'Medium',
        priorityScore: aiAnalysis.priorityScore || 50,
        riskLevel: aiAnalysis.priorityScore >= 85 ? 'Extreme' : aiAnalysis.priorityScore >= 65 ? 'High' : aiAnalysis.priorityScore >= 40 ? 'Moderate' : 'Low',
        department: aiAnalysis.department || 'General Municipal Division',
        safetyRecommendations: aiAnalysis.safetyWarning || aiAnalysis.safetyRecommendations || '',
        citizenSummary: aiAnalysis.executiveSummary || aiAnalysis.citizenSummary || '',
        authoritySummary: aiAnalysis.executiveSummary || aiAnalysis.authoritySummary || '',
        actionPlan: aiAnalysis.actionPlan || [],
        copilotDetails: {
          repairTeam: aiAnalysis.copilotDetails?.repairTeam || 'General Maintenance Squad',
          costCategory: aiAnalysis.copilotDetails?.costCategory || 'Medium',
          resolutionEstimate: aiAnalysis.resolutionTime || '3 Days'
        },
        isRealGemini: aiAnalysis.isRealGemini || false,
        imageAnalysis: aiAnalysis.imageAnalysis || null
      };

      console.log(`[DB Update] Updating incident ${incidentId} in SQLite with AI results...`);
      finalIncident = await dbService.updateIncident(incidentId, updates);
      console.log(`[DB Update] SQLite database update completed successfully for ${incidentId}.`);
    } else {
      // If Gemini fails and fallback fails, keep the incident but mark as "AI Analysis Pending"
      const updates = {
        safetyRecommendations: '* **AI Analysis Pending**: The AI analysis engine is currently offline. Retrying in the background.',
        citizenSummary: 'AI Analysis Pending. Your report is safely logged, but AI analysis is currently undergoing system retries.',
        authoritySummary: `AI Analysis Pending. Technical error details: ${analysisError?.message || 'Unknown Exception'}`
      };
      console.log(`[DB Update] Marking incident ${incidentId} as pending due to AI errors...`);
      finalIncident = await dbService.updateIncident(incidentId, updates);
      console.log(`[DB Update] SQLite update complete. Incident preserved in pending state.`);
    }

    // 5. RETURN FINAL RESPONSE
    console.log(`[Response] Sending HTTP 201 response. Incident ${incidentId} payload dispatched.`);
    console.log(`=== [${requestId}] SUBMISSION PIPELINE COMPLETED ===\n`);
    res.status(201).json(finalIncident);
  } catch (err) {
    console.error(`\n!!! [${requestId}] CRITICAL DATABASE PIPELINE FAILURE !!!`);
    console.error(err);
    console.error(`====================================================\n`);
    res.status(500).json({ error: `Database pipeline failure: ${err.message || 'Unknown SQLite write exception'}` });
  }
});

/**
 * PUT /api/incidents/:id
 * Updates an incident's fields (primarily used by officers to change status).
 */
app.put('/api/incidents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // 1. Fetch the current incident details from SQLite database
    const currentIncident = await dbService.getIncidentById(id);
    if (!currentIncident) {
      return res.status(404).json({ error: `Incident with ID ${id} not found` });
    }

    // 2. Manage resolvedAt timestamp based on status transitions
    if (updates.status === 'Resolved') {
      updates.resolvedAt = new Date().toISOString();
    } else if (updates.status && updates.status !== 'Resolved') {
      // If moved back to an active state, clear the resolved timestamp
      updates.resolvedAt = null;
    }

    // 3. Regenerate AI Officer Assistant recommendations if status changes
    if (updates.status && updates.status !== currentIncident.status) {
      console.log(`[AI Engine] Status change detected from "${currentIncident.status}" to "${updates.status}" for incident ${id}. Regenerating dispatcher recommendations...`);
      const customApiKey = req.headers['x-gemini-key'];
      
      try {
        const regeneratedCopilot = await aiService.regenerateOfficerRecommendations(
          currentIncident,
          updates.status,
          customApiKey
        );
        
        // Merge the regenerated copilot details back into the updates object
        updates.copilotDetails = {
          ...(currentIncident.copilotDetails || {}),
          ...regeneratedCopilot
        };
        
        // Also update the action plan checklist to match the new checklist steps
        if (regeneratedCopilot.repairChecklist) {
          updates.actionPlan = regeneratedCopilot.repairChecklist;
        }
        
        console.log(`[AI Engine] Successfully regenerated recommendations for incident ${id} matching status "${updates.status}".`);
      } catch (aiErr) {
        console.error(`[AI Engine] Failed to regenerate recommendations for incident ${id}:`, aiErr);
        // Fail-safe: do not block the status update if AI regeneration encounters an error
      }
    }
    
    const updatedIncident = await dbService.updateIncident(id, updates);
    console.log(`Incident ${id} updated successfully.`);
    res.json(updatedIncident);
  } catch (err) {
    console.error(`Failed to update incident ${req.params.id}:`, err);
    res.status(500).json({ error: err.message || 'Failed to update incident record' });
  }
});

/**
 * PUT /api/incidents/:id/vote
 * Handles citizen upvotes and verifications.
 * Increments upvote/verification counts and registers the voter's IP/ID to prevent abuse.
 */
app.put('/api/incidents/:id/vote', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, isVerification } = req.body; // isVerification is true if verification, false if upvote

    if (!userId) {
      return res.status(400).json({ error: 'Missing userId parameter' });
    }

    const incident = await dbService.getIncidentById(id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const votedUsers = incident.votedUsers || [];
    const voteKey = `${userId}_${isVerification ? 'verify' : 'upvote'}`;

    if (votedUsers.includes(voteKey)) {
      return res.status(400).json({ error: 'User has already performed this action on this incident' });
    }

    // Update counts and register action
    votedUsers.push(voteKey);
    
    const updates = {
      votedUsers: votedUsers
    };

    if (isVerification) {
      updates.verifications = (incident.verifications || 0) + 1;
    } else {
      updates.upvotes = (incident.upvotes || 0) + 1;
    }

    const updatedIncident = await dbService.updateIncident(id, updates);
    res.json(updatedIncident);
  } catch (err) {
    console.error(`Failed to record vote for incident ${req.params.id}:`, err);
    res.status(500).json({ error: 'Failed to record community vote' });
  }
});

/**
 * GET /api/ai/forecasts
 * Returns the AI Civic Forecasts including Hotspots and category predictions.
 */
app.get('/api/ai/forecasts', async (req, res) => {
  try {
    const incidents = await dbService.getIncidents();
    const customApiKey = req.headers['x-gemini-key'];
    const forecasts = await aiService.getForecasts(incidents, customApiKey);
    res.json(forecasts);
  } catch (err) {
    console.error('Failed to generate AI forecasts:', err);
    res.status(500).json({ error: 'Failed to generate AI civic risk forecasts' });
  }
});

/**
 * GET /api/ai/insights
 * Aggregates database records to return macro smart city insights.
 */
app.get('/api/ai/insights', async (req, res) => {
  try {
    const incidents = await dbService.getIncidents();
    const active = incidents.filter(i => i.status !== 'Resolved');
    
    if (incidents.length === 0) {
      return res.json({
        highRiskAreas: [],
        recurringIssues: [],
        departmentBottlenecks: [],
        infrastructureTrends: 'No historical trends available. Awaiting citizen submissions.',
        preventiveMaintenance: []
      });
    }

    const forecasts = await aiService.getForecasts(incidents);
    
    // Calculate department bottlenecks: count pending issues per department
    const deptPending = {};
    active.forEach(inc => {
      deptPending[inc.department] = (deptPending[inc.department] || 0) + 1;
    });

    const bottlenecks = Object.keys(deptPending).map(dept => ({
      department: dept,
      pendingCount: deptPending[dept],
      severityLevel: deptPending[dept] > 3 ? 'High' : deptPending[dept] > 1 ? 'Moderate' : 'Low'
    })).sort((a, b) => b.pendingCount - a.pendingCount);

    // High risk areas are the top hotspots
    const highRiskAreas = forecasts.hotspots.slice(0, 3).map(h => ({
      areaName: h.areaName,
      riskScore: h.riskScore,
      primaryThreat: h.primaryThreat,
      activeIssuesCount: h.activeIncidentsCount
    }));

    // Recurring issues are categories with high volume
    const catCounts = {};
    incidents.forEach(inc => {
      catCounts[inc.category] = (catCounts[inc.category] || 0) + 1;
    });
    const recurringIssues = Object.keys(catCounts)
      .map(cat => ({
        category: cat,
        totalReports: catCounts[cat],
        activeReports: active.filter(i => i.category === cat).length
      }))
      .sort((a, b) => b.totalReports - a.totalReports)
      .slice(0, 3);

    // Infrastructure risk trends synthesis
    let infrastructureTrends = 'Infrastructure stability is stable. The majority of reported incidents are undergoing scheduled investigation.';
    if (active.length > 5) {
      const criticalCount = active.filter(i => i.severity === 'Critical').length;
      if (criticalCount > 2) {
        infrastructureTrends = `Critical Alert: Infrastructure stress is elevating rapidly, primarily driven by ${criticalCount} active Critical hazards requiring emergency dispatch.`;
      } else {
        infrastructureTrends = `Active reports stand at ${active.length} across ${highRiskAreas.length} major zones, representing a moderate, expanding infrastructure strain.`;
      }
    }

    // Preventive maintenance actions from forecasts
    const preventiveMaintenance = [];
    Object.keys(forecasts.categoryForecasts).forEach(key => {
      const forecast = forecasts.categoryForecasts[key];
      if (forecast.score > 40) {
        preventiveMaintenance.push({
          category: key.toUpperCase(),
          riskScore: forecast.score,
          recommendation: forecast.recommendation
        });
      }
    });

    res.json({
      highRiskAreas,
      recurringIssues,
      departmentBottlenecks: bottlenecks,
      infrastructureTrends,
      preventiveMaintenance
    });
  } catch (err) {
    console.error('Failed to generate smart city insights:', err);
    res.status(500).json({ error: 'Failed to synthesize smart city analytics' });
  }
});

// =========================================================================
// SERVER STARTUP
// =========================================================================

// Initialize SQLite database, then start listening
dbService.init()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`========================================================`);
      console.log(`Community Hero AI Backend Server running on port ${PORT}`);
      console.log(`Press Ctrl+C to terminate`);
      console.log(`========================================================`);
    });
  })
  .catch((err) => {
    console.error('Database initialization failed. Server cannot start.', err);
    process.exit(1);
  });
