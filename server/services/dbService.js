const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'database.sqlite');

let db = null;

const dbService = {
  /**
   * Initializes the database connection and creates tables if they don't exist.
   * Returns a promise that resolves when the database is ready.
   */
  init() {
    return new Promise((resolve, reject) => {
      db = new sqlite3.Database(DB_PATH, (err) => {
        if (err) {
          console.error('Error opening SQLite database:', err);
          return reject(err);
        }
        
        console.log('SQLite database connected at:', DB_PATH);
        
        // Create incidents table
        const createTableQuery = `
          CREATE TABLE IF NOT EXISTS incidents (
            id TEXT PRIMARY KEY,
            category TEXT NOT NULL,
            description TEXT,
            imageUrl TEXT,
            status TEXT NOT NULL DEFAULT 'Pending',
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            address TEXT,
            upvotes INTEGER DEFAULT 0,
            verifications INTEGER DEFAULT 0,
            timestamp TEXT NOT NULL,
            severity TEXT DEFAULT 'Medium',
            priorityScore INTEGER DEFAULT 50,
            riskLevel TEXT DEFAULT 'Moderate',
            department TEXT,
            safetyRecommendations TEXT,
            citizenSummary TEXT,
            authoritySummary TEXT,
            actionPlan TEXT,
            copilotDetails TEXT,
            votedUsers TEXT,
            isRealGemini INTEGER DEFAULT 0,
            imageAnalysis TEXT
          )
        `;
        
        db.run(createTableQuery, (err) => {
          if (err) {
            console.error('Error creating incidents table:', err);
            return reject(err);
          }
          
          // Run migration to add resolvedAt column if it doesn't exist
          db.run("ALTER TABLE incidents ADD COLUMN resolvedAt TEXT", (alterErr) => {
            if (alterErr) {
              // Silence error if column already exists
              console.log("Database Migration: resolvedAt column already verified.");
            } else {
              console.log("Database Migration: Added resolvedAt column to incidents table.");
            }
          });
          
          // Create indexes for fast querying
          db.run('CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status)');
          db.run('CREATE INDEX IF NOT EXISTS idx_incidents_category ON incidents(category)');
          db.run('CREATE INDEX IF NOT EXISTS idx_incidents_severity ON incidents(severity)');
          
          console.log('SQLite tables and indexes initialized successfully.');
          resolve();
        });
      });
    });
  },

  /**
   * Fetches all incidents.
   */
  getIncidents() {
    return new Promise((resolve, reject) => {
      const query = 'SELECT * FROM incidents ORDER BY timestamp DESC';
      db.all(query, [], (err, rows) => {
        if (err) {
          console.error('Error fetching incidents:', err);
          return reject(err);
        }
        
        // Parse JSON fields
        const incidents = rows.map(row => this._parseIncidentFields(row));
        resolve(incidents);
      });
    });
  },

  /**
   * Fetches a single incident by ID.
   */
  getIncidentById(id) {
    return new Promise((resolve, reject) => {
      const query = 'SELECT * FROM incidents WHERE id = ?';
      db.get(query, [id], (err, row) => {
        if (err) {
          console.error(`Error fetching incident ${id}:`, err);
          return reject(err);
        }
        if (!row) {
          return resolve(null);
        }
        resolve(this._parseIncidentFields(row));
      });
    });
  },

  /**
   * Creates a new incident in the database.
   */
  createIncident(incident) {
    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO incidents (
          id, category, description, imageUrl, status, latitude, longitude, address,
          upvotes, verifications, timestamp, severity, priorityScore, riskLevel,
          department, safetyRecommendations, citizenSummary, authoritySummary,
          actionPlan, copilotDetails, votedUsers, isRealGemini, imageAnalysis
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const params = [
        incident.id,
        incident.category,
        incident.description || '',
        incident.imageUrl || '',
        incident.status || 'Pending',
        incident.latitude,
        incident.longitude,
        incident.address || '',
        incident.upvotes || 0,
        incident.verifications || 0,
        incident.timestamp,
        incident.severity || 'Medium',
        incident.priorityScore || 50,
        incident.riskLevel || 'Moderate',
        incident.department || 'General Municipal Administration',
        incident.safetyRecommendations || '',
        incident.citizenSummary || '',
        incident.authoritySummary || '',
        JSON.stringify(incident.actionPlan || []),
        JSON.stringify(incident.copilotDetails || {}),
        JSON.stringify(incident.votedUsers || []),
        incident.isRealGemini ? 1 : 0,
        JSON.stringify(incident.imageAnalysis || null)
      ];

      db.run(query, params, function(err) {
        if (err) {
          console.error('Error inserting incident:', err);
          return reject(err);
        }
        resolve(incident);
      });
    });
  },

  /**
   * Updates an existing incident with the provided fields.
   */
  updateIncident(id, updates) {
    return new Promise((resolve, reject) => {
      // Build update query dynamically
      const keys = Object.keys(updates);
      if (keys.length === 0) {
        return reject(new Error('No fields to update'));
      }

      const setClause = keys.map(key => `${key} = ?`).join(', ');
      const query = `UPDATE incidents SET ${setClause} WHERE id = ?`;
      
      const params = keys.map(key => {
        const value = updates[key];
        // Serialize objects/arrays to JSON string for SQLite
        if (typeof value === 'object' && value !== null) {
          return JSON.stringify(value);
        }
        return value;
      });
      params.push(id);

      db.run(query, params, function(err) {
        if (err) {
          console.error(`Error updating incident ${id}:`, err);
          return reject(err);
        }
        if (this.changes === 0) {
          return reject(new Error(`Incident with ID ${id} not found`));
        }
        
        // Fetch and return the updated incident
        dbService.getIncidentById(id).then(resolve).catch(reject);
      });
    });
  },

  /**
   * Helper function to parse JSON strings back into objects/arrays for the API.
   */
  _parseIncidentFields(row) {
    const parsed = { ...row };
    
    try {
      parsed.actionPlan = row.actionPlan ? JSON.parse(row.actionPlan) : [];
    } catch (e) {
      parsed.actionPlan = [];
    }

    try {
      parsed.copilotDetails = row.copilotDetails ? JSON.parse(row.copilotDetails) : {};
    } catch (e) {
      parsed.copilotDetails = {};
    }

    try {
      parsed.votedUsers = row.votedUsers ? JSON.parse(row.votedUsers) : [];
    } catch (e) {
      parsed.votedUsers = [];
    }

    // Standardize lat/lng names for the frontend
    parsed.lat = row.latitude;
    parsed.lng = row.longitude;
    parsed.isRealGemini = row.isRealGemini === 1;

    try {
      parsed.imageAnalysis = row.imageAnalysis ? JSON.parse(row.imageAnalysis) : null;
    } catch (e) {
      parsed.imageAnalysis = null;
    }

    return parsed;
  }
};

module.exports = dbService;
