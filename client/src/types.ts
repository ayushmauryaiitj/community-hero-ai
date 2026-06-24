export interface CopilotDetails {
  repairTeam: string;
  costCategory: 'Low' | 'Medium' | 'High' | 'Capital Intensive';
  resolutionEstimate: string;
  estimatedBudget?: string;
  estimatedCompletionTime?: string;
  resourceRequirements?: string[];
  repairChecklist?: string[];
  aiRecommendations?: string;
  repairStrategy?: string;
  escalationSuggestions?: string;
}

export interface Incident {
  id: string;
  category: string;
  description: string;
  imageUrl: string;
  status: 'Pending' | 'Under Investigation' | 'Action Scheduled' | 'Resolved';
  lat: number;
  lng: number;
  address: string;
  upvotes: number;
  verifications: number;
  timestamp: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  priorityScore: number;
  riskLevel: 'Extreme' | 'High' | 'Moderate' | 'Low';
  department: string;
  safetyRecommendations: string;
  citizenSummary: string;
  authoritySummary: string;
  actionPlan: string[];
  copilotDetails: CopilotDetails;
  votedUsers: string[];
  isRealGemini?: boolean;
  imageAnalysis?: ImageAnalysis | null;
}

export interface ImageAnalysis {
  detectedHazards: string[];
  descriptionComparison: string;
  confidenceScore: number;
  imageSummary: string;
  riskAssessment: string;
}

export interface AIAnalysis {
  category: string;
  subcategory: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  confidence: number;
  priorityScore: number;
  riskLevel: 'Extreme' | 'High' | 'Moderate' | 'Low';
  department: string;
  safetyRecommendations: string;
  citizenSummary: string;
  authoritySummary: string;
  actionPlan: string[];
  copilotDetails: CopilotDetails;
}

export interface HotspotArea {
  areaName: string;
  riskScore: number;
  activeIncidentsCount: number;
  resolvedIncidentsCount: number;
  primaryThreat: string;
  hotspotType?: string;
  aiSummary?: string;
  incidents?: Incident[];
}

export interface CategoryForecast {
  score: number;
  trend: 'Increasing' | 'Stable' | 'Decreasing';
  recommendation: string;
}

export interface CivicForecasts {
  hotspots: HotspotArea[];
  categoryForecasts: {
    potholes: CategoryForecast;
    waterlogging: CategoryForecast;
    garbage: CategoryForecast;
    streetlights: CategoryForecast;
  };
}

export interface SmartCityInsights {
  highRiskAreas: {
    areaName: string;
    riskScore: number;
    primaryThreat: string;
    activeIssuesCount: number;
  }[];
  recurringIssues: {
    category: string;
    totalReports: number;
    activeReports: number;
  }[];
  departmentBottlenecks: {
    department: string;
    pendingCount: number;
    severityLevel: 'High' | 'Moderate' | 'Low';
  }[];
  infrastructureTrends: string;
  preventiveMaintenance: {
    category: string;
    riskScore: number;
    recommendation: string;
  }[];
}
