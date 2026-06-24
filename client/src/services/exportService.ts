import { Incident, SmartCityInsights, CivicForecasts } from '../types';

export const exportService = {
  /**
   * Exports a detailed single incident report as a professional PDF.
   */
  exportSingleIncident(incident: Incident) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to export reports.');
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Municipal Work Order - ${incident.id}</title>
        <style>
          body {
            font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 30px;
            background-color: #ffffff;
            line-height: 1.45;
          }
          .header {
            border-bottom: 4px solid #5b21b6;
            padding-bottom: 15px;
            margin-bottom: 25px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .header-title h1 {
            margin: 0;
            font-size: 24px;
            color: #1e1b4b;
            font-weight: 800;
            letter-spacing: -0.5px;
            text-transform: uppercase;
          }
          .header-title p {
            margin: 3px 0 0 0;
            color: #64748b;
            font-size: 12px;
            font-weight: 600;
            letter-spacing: 0.5px;
            text-transform: uppercase;
          }
          .badge-id {
            background-color: #1e1b4b;
            color: #ffffff;
            padding: 6px 14px;
            border-radius: 6px;
            font-weight: 800;
            font-family: monospace;
            font-size: 14px;
            border: 1px solid #1e1b4b;
          }
          .section-title {
            font-size: 12px;
            font-weight: 800;
            color: #4338ca;
            text-transform: uppercase;
            letter-spacing: 1px;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 4px;
            margin-top: 25px;
            margin-bottom: 15px;
          }
          .grid-2 {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 20px;
          }
          .grid-3 {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 15px;
            margin-bottom: 20px;
          }
          .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
          }
          .meta-table td {
            padding: 8px 12px;
            border: 1px solid #e2e8f0;
            font-size: 13px;
          }
          .meta-table td.label {
            font-weight: 700;
            color: #475569;
            background-color: #f8fafc;
            width: 30%;
          }
          .meta-table td.value {
            color: #0f172a;
            font-weight: 500;
          }
          .card {
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 18px;
            background-color: #faf5ff;
            border-left: 4px solid #6d28d9;
            margin-bottom: 20px;
          }
          .card-title {
            font-size: 14px;
            font-weight: 700;
            color: #1e1b4b;
            margin-top: 0;
            margin-bottom: 10px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .badge {
            display: inline-block;
            padding: 3px 8px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
          }
          .badge-critical { background-color: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
          .badge-high { background-color: #ffedd5; color: #9a3412; border: 1px solid #fdba74; }
          .badge-medium { background-color: #fef9c3; color: #854d0e; border: 1px solid #fde047; }
          .badge-low { background-color: #dcfce7; color: #166534; border: 1px solid #86efac; }
          
          .badge-resolved { background-color: #dcfce7; color: #166534; }
          .badge-pending { background-color: #fee2e2; color: #991b1b; }
          .badge-investigating { background-color: #e0f2fe; color: #075985; }
          .badge-scheduled { background-color: #f3e8ff; color: #6b21a8; }
          
          .badge-tag {
            background-color: #f1f5f9;
            color: #475569;
            border: 1px solid #cbd5e1;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 10px;
            font-weight: 600;
            margin-right: 4px;
            margin-bottom: 4px;
            display: inline-block;
          }
          .checklist-item {
            display: flex;
            align-items: flex-start;
            margin-bottom: 8px;
            font-size: 12px;
          }
          .checkbox {
            width: 14px;
            height: 14px;
            border: 1.5px solid #64748b;
            border-radius: 3px;
            margin-right: 8px;
            margin-top: 2px;
            flex-shrink: 0;
          }
          .checkbox.checked {
            background-color: #10b981;
            border-color: #10b981;
            position: relative;
          }
          .checkbox.checked::after {
            content: '';
            position: absolute;
            left: 4px;
            top: 1px;
            width: 4px;
            height: 7px;
            border: solid white;
            border-width: 0 1.5px 1.5px 0;
            transform: rotate(45deg);
          }
          .incident-image {
            width: 100%;
            max-height: 220px;
            object-fit: cover;
            border-radius: 6px;
            border: 1px solid #cbd5e1;
            margin-top: 5px;
          }
          .footer {
            margin-top: 40px;
            border-top: 1px solid #e2e8f0;
            padding-top: 15px;
            text-align: center;
            font-size: 11px;
            color: #94a3b8;
          }
          .field-block {
            margin-bottom: 15px;
            font-size: 13px;
          }
          .field-label {
            font-weight: 700;
            color: #334155;
            display: block;
            margin-bottom: 4px;
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .field-content {
            color: #0f172a;
          }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="header-title">
            <h1>Municipal Dispatch Work Order</h1>
            <p>Community Hero AI • Smart City Command Terminal</p>
          </div>
          <div class="badge-id">${incident.id}</div>
        </div>

        <!-- Section 1: Dispatch Status & Critical Telemetry -->
        <table class="meta-table">
          <tr>
            <td class="label">Incident Category</td>
            <td class="value" style="font-weight: 700; color: #4338ca;">${incident.category}</td>
            <td class="label">Resolution Status</td>
            <td class="value">
              <span class="badge badge-${incident.status === 'Under Investigation' ? 'investigating' : incident.status === 'Action Scheduled' ? 'scheduled' : incident.status.toLowerCase()}">${incident.status}</span>
            </td>
          </tr>
          <tr>
            <td class="label">Safety Severity</td>
            <td class="value">
              <span class="badge badge-${incident.severity.toLowerCase()}">${incident.severity}</span>
            </td>
            <td class="label">Priority Index Score</td>
            <td class="value" style="font-weight: 800; color: #b91c1c;">${incident.priorityScore}/100</td>
          </tr>
          <tr>
            <td class="label">Reported Address</td>
            <td class="value">${incident.address}</td>
            <td class="label">Incident Coordinates</td>
            <td class="value" style="font-family: monospace;">${incident.lat.toFixed(6)}, ${incident.lng.toFixed(6)}</td>
          </tr>
          <tr>
            <td class="label">Submission Date</td>
            <td class="value">${new Date(incident.timestamp).toLocaleString()}</td>
            <td class="label">Pedigree Identification</td>
            <td class="value" style="font-weight: 700; color: #6d28d9;">
              ${incident.isRealGemini ? '✨ Live Gemini 2.5 Flash' : '⚙️ Simulated Diagnostics'}
            </td>
          </tr>
        </table>

        <!-- Section 2: Case Details & Citizen Input -->
        <div class="section-title">Case Details & Citizen Input</div>
        <div class="grid-2">
          <div>
            <div class="field-block">
              <span class="field-label">Citizen Description of Hazard</span>
              <div class="field-content" style="white-space: pre-line; background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 6px; font-size: 13px;">
                "${incident.description || 'No citizen narrative provided.'}"
              </div>
            </div>
            <div class="grid-2" style="margin-top: 15px;">
              <div>
                <span class="field-label">Citizen Upvotes</span>
                <span class="badge" style="background-color: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; font-size: 12px;">👍 ${incident.upvotes} Upvotes</span>
              </div>
              <div>
                <span class="field-label">Local Verifications</span>
                <span class="badge" style="background-color: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; font-size: 12px;">✅ ${incident.verifications} Verifications</span>
              </div>
            </div>
          </div>
          <div>
            <span class="field-label">Visual Evidence Log</span>
            ${incident.imageUrl ? `
              <img class="incident-image" src="${incident.imageUrl}" alt="Visual Evidence" />
            ` : `
              <div style="height: 150px; background-color: #f8fafc; border: 1.5px dashed #cbd5e1; border-radius: 6px; display: flex; items-center; justify-content: center; color: #94a3b8; font-size: 12px; font-weight: bold; flex-direction: column; text-align: center; line-height: 1.5; padding-top: 40px;">
                📷 No Photographic Evidence<br>Submitted by Citizen
              </div>
            `}
          </div>
        </div>

        <!-- Section 3: AI Visual Telemetry Verification -->
        ${incident.imageAnalysis ? `
          <div class="section-title">AI Visual Verification Telemetry</div>
          <div class="card" style="background-color: #f5f3ff; border-left-color: #4f46e5; margin-bottom: 20px; padding: 15px;">
            <div class="grid-3" style="margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px;">
              <div>
                <span class="field-label" style="font-size: 10px;">Detection Pedigree</span>
                <span class="badge" style="background-color: #e0e7ff; color: #3730a3; border: 1px solid #c7d2fe;">Gemini Vision API</span>
              </div>
              <div>
                <span class="field-label" style="font-size: 10px;">AI Detection Confidence</span>
                <strong style="font-size: 16px; color: #4f46e5;">${incident.imageAnalysis.confidenceScore}%</strong>
              </div>
              <div>
                <span class="field-label" style="font-size: 10px;">Detected Visual Hazards</span>
                <div style="margin-top: 2px;">
                  ${incident.imageAnalysis.detectedHazards.map(h => `<span class="badge-tag">${h}</span>`).join('')}
                </div>
              </div>
            </div>
            <div class="field-block">
              <span class="field-label">AI Visual Summary</span>
              <p class="field-content" style="margin: 0; font-size: 12px;">${incident.imageAnalysis.imageSummary}</p>
            </div>
            <div class="field-block">
              <span class="field-label">AI Description vs. Image Correlation</span>
              <p class="field-content" style="margin: 0; font-size: 12px; italic">"${incident.imageAnalysis.descriptionComparison}"</p>
            </div>
            <div class="field-block" style="margin-bottom: 0;">
              <span class="field-label">Visual Safety Risk Assessment</span>
              <p class="field-content" style="margin: 0; font-size: 12px; color: #b91c1c; font-weight: 600;">⚠️ ${incident.imageAnalysis.riskAssessment}</p>
            </div>
          </div>
        ` : ''}

        <!-- Section 4: Smart City Strategic Diagnostics -->
        <div class="section-title">Smart City AI Strategic Diagnostics</div>
        <div class="grid-2">
          <div>
            <div class="field-block">
              <span class="field-label">Executive Summary (Citizen Brief)</span>
              <div class="field-content" style="font-size: 13px;">${incident.citizenSummary || 'Awaiting synthesis.'}</div>
            </div>
            <div class="field-block" style="margin-bottom: 0;">
              <span class="field-label">Technical Summary (Authority Brief)</span>
              <div class="field-content" style="font-size: 13px;">${incident.authoritySummary || 'Awaiting synthesis.'}</div>
            </div>
          </div>
          <div>
            <div class="card" style="background-color: #fef2f2; border-left-color: #ef4444; margin-bottom: 0; padding: 15px;">
              <h4 class="card-title" style="color: #991b1b; margin-bottom: 8px;">🛡️ Public Safety Instructions</h4>
              <div style="font-size: 12px; color: #7f1d1d;">
                ${incident.safetyRecommendations ? incident.safetyRecommendations.replace(/\*/g, '•').replace(/\n/g, '<br>') : 'No immediate safety advisories logged.'}
              </div>
            </div>
          </div>
        </div>

        <!-- Section 5: AI Dispatch Planning, Budget & Checklist -->
        <div class="section-title">AI Dispatch Planning, Budget & Telemetry</div>
        <div class="grid-2">
          <table class="meta-table" style="margin-bottom: 0;">
            <tr>
              <td class="label">Assigned Squad</td>
              <td class="value" style="font-weight: 700; color: #0f172a;">${incident.copilotDetails.repairTeam || 'General Maintenance Crew'}</td>
            </tr>
            <tr>
              <td class="label">Estimated Budget</td>
              <td class="value" style="font-weight: 800; color: #16a34a; font-size: 14px;">${incident.copilotDetails.estimatedBudget || '$1,200'}</td>
            </tr>
            <tr>
              <td class="label">Cost Category</td>
              <td class="value" style="font-weight: 600;">${incident.copilotDetails.costCategory || 'Medium'}</td>
            </tr>
            <tr>
              <td class="label">Est. Completion Time</td>
              <td class="value" style="font-weight: 700; color: #4f46e5;">${incident.copilotDetails.estimatedCompletionTime || incident.copilotDetails.resolutionEstimate || '3 Days'}</td>
            </tr>
            <tr>
              <td class="label">Assigned Department</td>
              <td class="value" style="font-weight: 600;">${incident.department}</td>
            </tr>
          </table>

          <div>
            <span class="field-label">Required Tools & Resource Inventory</span>
            <div style="margin-bottom: 15px; margin-top: 5px;">
              ${incident.copilotDetails.resourceRequirements && incident.copilotDetails.resourceRequirements.length > 0 
                ? incident.copilotDetails.resourceRequirements.map(r => `<span class="badge-tag" style="background-color: #f8fafc; border-color: #cbd5e1; font-size: 10px; font-weight: bold; margin-bottom: 6px; padding: 4px 8px;">📦 ${r}</span>`).join(' ') 
                : '<div style="font-size: 12px; color: #94a3b8;">No specific tools logged in inventory.</div>'}
            </div>
            
            <span class="field-label">Technical Repair Checklist</span>
            <div style="margin-top: 5px;">
              ${incident.copilotDetails.repairChecklist && incident.copilotDetails.repairChecklist.length > 0 
                ? incident.copilotDetails.repairChecklist.map(step => `
                    <div class="checklist-item">
                      <div class="checkbox ${incident.status === 'Resolved' ? 'checked' : ''}"></div>
                      <div>${step}</div>
                    </div>
                  `).join('') 
                : (incident.actionPlan && incident.actionPlan.length > 0 
                    ? incident.actionPlan.map(step => `
                        <div class="checklist-item">
                          <div class="checkbox ${incident.status === 'Resolved' ? 'checked' : ''}"></div>
                          <div>${step}</div>
                        </div>
                      `).join('')
                    : '<div style="font-size: 12px; color: #94a3b8;">No technical checklist compiled.</div>'
                  )
              }
            </div>
          </div>
        </div>

        <!-- Section 6: AI Tactical Operations & Strategy -->
        <div class="section-title">AI Tactical Operations & Phase Strategy</div>
        <div class="grid-3" style="margin-bottom: 0;">
          <div class="card" style="margin-bottom: 0; background-color: #faf5ff; border-left-color: #8b5cf6; padding: 14px;">
            <h4 class="card-title" style="font-size: 11px; margin-bottom: 6px; color: #6d28d9;">AI Recommendation</h4>
            <p style="margin: 0; font-size: 11px; color: #475569; leading-relaxed">${incident.copilotDetails.aiRecommendations || 'Evaluate site conditions and establish standard safety perimeter.'}</p>
          </div>
          <div class="card" style="margin-bottom: 0; background-color: #eff6ff; border-left-color: #3b82f6; padding: 14px;">
            <h4 class="card-title" style="font-size: 11px; margin-bottom: 6px; color: #2563eb;">Repair Strategy</h4>
            <p style="margin: 0; font-size: 11px; color: #475569; leading-relaxed">${incident.copilotDetails.repairStrategy || 'Execute standard municipal repair checklist matching category.'}</p>
          </div>
          <div class="card" style="margin-bottom: 0; background-color: #fff1f2; border-left-color: #f43f5e; padding: 14px;">
            <h4 class="card-title" style="font-size: 11px; margin-bottom: 6px; color: #e11d48;">Escalation Triggers</h4>
            <p style="margin: 0; font-size: 11px; color: #475569; leading-relaxed">${incident.copilotDetails.escalationSuggestions || 'Escalate to Chief Dispatcher if field repair backlog exceeds 48 hours.'}</p>
          </div>
        </div>

        <div class="footer">
          <p>This document is an authorized municipal-grade dispatch work ticket compiled by Community Hero AI Dispatch Services.</p>
          <p>Report Pedigree: ${incident.id} • Date Exported: ${new Date().toLocaleString()} • Authorized Signature: Smart City Command Terminal</p>
          <p class="no-print" style="margin-top: 15px;">
            <button onclick="window.print()" style="background-color: #1e1b4b; color: white; border: none; padding: 10px 20px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">Print Work Order Ticket</button>
          </p>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  },

  /**
   * Exports an executive briefing of all active critical incidents for municipal dispatchers.
   */
  exportAuthorityReport(incidents: Incident[]) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to export reports.');
      return;
    }

    const criticalIncidents = incidents.filter(i => i.severity === 'Critical' || i.severity === 'High');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Municipal Dispatch Briefing</title>
        <style>
          body {
            font-family: 'Segoe UI', Roboto, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 40px;
          }
          .header {
            border-bottom: 3px solid #b91c1c;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          .header h1 {
            margin: 0;
            color: #991b1b;
            font-size: 26px;
          }
          .header p {
            margin: 5px 0 0 0;
            color: #64748b;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 30px;
          }
          th {
            background-color: #f8fafc;
            border-bottom: 2px solid #e2e8f0;
            color: #475569;
            font-weight: 700;
            text-align: left;
            padding: 12px;
            font-size: 13px;
          }
          td {
            padding: 12px;
            border-bottom: 1px solid #e2e8f0;
            font-size: 13px;
          }
          .badge {
            display: inline-block;
            padding: 3px 6px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: 700;
          }
          .badge-critical { background-color: #fee2e2; color: #991b1b; }
          .badge-high { background-color: #ffedd5; color: #9a3412; }
          
          .badge-pending { background-color: #fee2e2; color: #991b1b; }
          .badge-investigating { background-color: #e0f2fe; color: #075985; }
          .badge-scheduled { background-color: #f3e8ff; color: #6b21a8; }

          .summary-box {
            background-color: #fef2f2;
            border: 1px solid #fee2e2;
            border-radius: 8px;
            padding: 15px 20px;
            margin-bottom: 25px;
            color: #991b1b;
            font-weight: 600;
            font-size: 14px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>MUNICIPAL DISPATCH BRIEFING</h1>
          <p>Community Hero AI - Critical & High Severity Incidents Briefing | Generated: ${new Date().toLocaleString()}</p>
        </div>

        <div class="summary-box">
          ⚠️ ALERT: A total of ${criticalIncidents.length} active Critical and High severity hazards require immediate municipal evaluation and dispatch scheduling.
        </div>

        <table>
          <thead>
            <tr>
              <th>Incident ID</th>
              <th>Category</th>
              <th>Location Address</th>
              <th>Severity</th>
              <th>Priority Score</th>
              <th>Responsible Department</th>
              <th>Status</th>
              <th>Est. Cost</th>
            </tr>
          </thead>
          <tbody>
            ${criticalIncidents.length > 0 ? criticalIncidents.map(inc => `
              <tr>
                <td style="font-family: monospace; font-weight: 700;">${inc.id}</td>
                <td><strong>${inc.category}</strong></td>
                <td>${inc.address}</td>
                <td><span class="badge badge-${inc.severity.toLowerCase()}">${inc.severity}</span></td>
                <td style="font-weight: 700; color: #b91c1c;">${inc.priorityScore}/100</td>
                <td>${inc.department}</td>
                <td><span class="badge badge-${inc.status === 'Under Investigation' ? 'investigating' : inc.status === 'Action Scheduled' ? 'scheduled' : inc.status.toLowerCase()}">${inc.status}</span></td>
                <td>${inc.copilotDetails.costCategory || 'Medium'}</td>
              </tr>
            `).join('') : '<tr><td colspan="8" style="text-align:center; padding: 20px; color: #64748b;">No active Critical or High severity incidents found.</td></tr>'}
          </tbody>
        </table>

        <div style="text-align: center; margin-top: 40px;" class="no-print">
          <button onclick="window.print()" style="background-color: #b91c1c; color: white; border: none; padding: 10px 20px; border-radius: 6px; font-weight: bold; cursor: pointer;">Print Dispatch Briefing</button>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  },

  /**
   * Exports a comprehensive Smart City risk analysis report.
   */
  exportSmartCityReport(insights: SmartCityInsights, forecasts: CivicForecasts) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to export reports.');
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Smart City Infrastructure Report</title>
        <style>
          body {
            font-family: 'Segoe UI', Roboto, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 40px;
          }
          .header {
            border-bottom: 3px solid #7c3aed;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          .header h1 {
            margin: 0;
            color: #5b21b6;
            font-size: 26px;
          }
          .header p {
            margin: 5px 0 0 0;
            color: #64748b;
          }
          .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 25px;
            margin-bottom: 30px;
          }
          .card {
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 20px;
            background-color: #f8fafc;
          }
          .card-title {
            font-size: 16px;
            font-weight: 700;
            color: #0f172a;
            margin-top: 0;
            margin-bottom: 12px;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 6px;
          }
          .trend-box {
            background-color: #f5f3ff;
            border: 1px solid #ddd6fe;
            border-radius: 8px;
            padding: 15px;
            margin-bottom: 25px;
            font-size: 14px;
            color: #5b21b6;
            line-height: 1.6;
          }
          .list-item {
            margin-bottom: 10px;
            font-size: 13px;
          }
          .recommendation-card {
            border-left: 4px solid #7c3aed;
            background-color: #faf5ff;
            padding: 12px;
            margin-bottom: 12px;
            border-radius: 0 6px 6px 0;
            font-size: 13px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>SMART CITY INFRASTRUCTURE RISK ANALYSIS</h1>
          <p>Community Hero AI - Predictive Planning & Maintenance Brief | Generated: ${new Date().toLocaleString()}</p>
        </div>

        <div class="trend-box">
          <strong>📊 AI Infrastructure Risk Trend Summary:</strong><br>
          ${insights.infrastructureTrends}
        </div>

        <div class="grid">
          <div class="card">
            <h2 class="card-title">Top Hotspot Risk Rankings</h2>
            ${forecasts.hotspots && forecasts.hotspots.length > 0 ? forecasts.hotspots.map((hot, idx) => `
              <div class="list-item" style="display: flex; justify-content: space-between; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px;">
                <span><strong>${idx + 1}. ${hot.areaName}</strong></span>
                <span style="font-weight: bold; color: ${hot.riskScore > 80 ? '#b91c1c' : hot.riskScore > 50 ? '#d97706' : '#16a34a'};">
                  Risk Score: ${hot.riskScore} (Threat: ${hot.primaryThreat})
                </span>
              </div>
            `).join('') : '<p style="color: #64748b; font-size:13px;">No hotspot areas identified.</p>'}
          </div>

          <div class="card">
            <h2 class="card-title">Department Workload & Bottlenecks</h2>
            ${insights.departmentBottlenecks && insights.departmentBottlenecks.length > 0 ? insights.departmentBottlenecks.map(dept => `
              <div class="list-item" style="display: flex; justify-content: space-between; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px;">
                <span>${dept.department}</span>
                <span style="font-weight: bold;">
                  ${dept.pendingCount} pending issues 
                  <span style="color: ${dept.severityLevel === 'High' ? '#b91c1c' : '#475569'};">(${dept.severityLevel} Strain)</span>
                </span>
              </div>
            `).join('') : '<p style="color: #64748b; font-size:13px;">No workloads recorded.</p>'}
          </div>
        </div>

        <div class="card" style="margin-bottom: 30px;">
          <h2 class="card-title">AI Civic Forecasts & Predictive Recommendations</h2>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
            <div>
              <h3 style="font-size: 14px; margin-bottom: 10px;">Road & Pothole Forecast</h3>
              <div class="recommendation-card">
                <strong>Probability: ${forecasts.categoryForecasts.potholes.score}%</strong> | Trend: ${forecasts.categoryForecasts.potholes.trend}<br>
                ${forecasts.categoryForecasts.potholes.recommendation}
              </div>

              <h3 style="font-size: 14px; margin-bottom: 10px;">Waterlogging & Flooding Forecast</h3>
              <div class="recommendation-card">
                <strong>Probability: ${forecasts.categoryForecasts.waterlogging.score}%</strong> | Trend: ${forecasts.categoryForecasts.waterlogging.trend}<br>
                ${forecasts.categoryForecasts.waterlogging.recommendation}
              </div>
            </div>

            <div>
              <h3 style="font-size: 14px; margin-bottom: 10px;">Waste & Garbage Accumulation</h3>
              <div class="recommendation-card">
                <strong>Probability: ${forecasts.categoryForecasts.garbage.score}%</strong> | Trend: ${forecasts.categoryForecasts.garbage.trend}<br>
                ${forecasts.categoryForecasts.garbage.recommendation}
              </div>

              <h3 style="font-size: 14px; margin-bottom: 10px;">Lighting & Grid Failure</h3>
              <div class="recommendation-card">
                <strong>Probability: ${forecasts.categoryForecasts.streetlights.score}%</strong> | Trend: ${forecasts.categoryForecasts.streetlights.trend}<br>
                ${forecasts.categoryForecasts.streetlights.recommendation}
              </div>
            </div>
          </div>
        </div>

        <div style="text-align: center; margin-top: 40px;" class="no-print">
          <button onclick="window.print()" style="background-color: #7c3aed; color: white; border: none; padding: 10px 20px; border-radius: 6px; font-weight: bold; cursor: pointer;">Print Smart City Briefing</button>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }
};
