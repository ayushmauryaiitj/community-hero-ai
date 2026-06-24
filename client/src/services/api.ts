import { Incident, CivicForecasts, SmartCityInsights } from '../types';

const API_BASE_URL = 'http://localhost:3001/api';

// Retrieve saved Gemini API Key from localStorage
export const getGeminiApiKey = (): string => {
  return localStorage.getItem('community_hero_gemini_key') || '';
};

export const saveGeminiApiKey = (key: string): void => {
  localStorage.setItem('community_hero_gemini_key', key);
};

export const clearGeminiApiKey = (): void => {
  localStorage.removeItem('community_hero_gemini_key');
};

// Common fetch headers wrapper
const getHeaders = (): HeadersInit => {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  
  const apiKey = getGeminiApiKey();
  if (apiKey) {
    headers['x-gemini-key'] = apiKey;
  }
  
  return headers;
};

export const api = {
  /**
   * Fetches all incidents.
   */
  async getIncidents(): Promise<Incident[]> {
    const response = await fetch(`${API_BASE_URL}/incidents`, {
      headers: getHeaders(),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch incidents');
    }
    return response.json();
  },

  /**
   * Fetches a single incident by ID.
   */
  async getIncidentById(id: string): Promise<Incident> {
    const response = await fetch(`${API_BASE_URL}/incidents/${id}`, {
      headers: getHeaders(),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch incident ${id}`);
    }
    return response.json();
  },

  /**
   * Performs duplicate check for a draft report.
   */
  async checkDuplicates(draft: {
    category: string;
    description: string;
    latitude: number;
    longitude: number;
  }): Promise<{
    isDuplicate: boolean;
    similarityScore: number;
    duplicateIncident: Incident | null;
  }> {
    const response = await fetch(`${API_BASE_URL}/incidents/duplicate-check`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(draft),
    });
    if (!response.ok) {
      throw new Error('Duplicate check failed');
    }
    return response.json();
  },

  /**
   * Submits a new citizen report.
   * Can bypass duplicate check if forceCreate is true.
   */
  async createIncident(
    draft: {
      category: string;
      description: string;
      imageUrl?: string;
      latitude: number;
      longitude: number;
      address?: string;
    },
    forceCreate = false
  ): Promise<Incident | { isDuplicate: boolean; similarityScore: number; duplicateIncident: Incident }> {
    const response = await fetch(`${API_BASE_URL}/incidents`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ ...draft, forceCreate }),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || 'Failed to create incident report');
    }
    return response.json();
  },

  /**
   * Updates an incident (e.g. changing its status).
   */
  async updateIncident(id: string, updates: Partial<Incident>): Promise<Incident> {
    const response = await fetch(`${API_BASE_URL}/incidents/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(updates),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to update incident ${id}`);
    }
    return response.json();
  },

  /**
   * Citizens vote or verify an incident.
   */
  async voteIncident(id: string, userId: string, isVerification: boolean): Promise<Incident> {
    const response = await fetch(`${API_BASE_URL}/incidents/${id}/vote`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ userId, isVerification }),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || 'Failed to submit community vote');
    }
    return response.json();
  },

  /**
   * Fetches AI Civic Forecast dashboard data.
   */
  async getForecasts(): Promise<CivicForecasts> {
    const response = await fetch(`${API_BASE_URL}/ai/forecasts`, {
      headers: getHeaders(),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch AI forecasts');
    }
    return response.json();
  },

  /**
   * Fetches Smart City Insights.
   */
  async getSmartCityInsights(): Promise<SmartCityInsights> {
    const response = await fetch(`${API_BASE_URL}/ai/insights`, {
      headers: getHeaders(),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch smart city insights');
    }
    return response.json();
  }
};
