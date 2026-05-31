import sqlite3 from 'sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const dbPath = path.join(__dirname, '..', 'data', 'ecm.db')

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message)
  } else {
    console.log('Connected to SQLite database')
    initTables()
  }
})

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS process_params (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      voltage REAL NOT NULL,
      electrolyte_flow REAL NOT NULL,
      initial_gap REAL NOT NULL,
      tool_feed_rate REAL NOT NULL,
      electrolyte_conductivity REAL NOT NULL,
      faraday_constant REAL NOT NULL,
      atomic_mass REAL NOT NULL,
      valence REAL NOT NULL,
      material_density REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `)

  db.run(`
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      process_params_id INTEGER,
      simulation_time REAL NOT NULL,
      current_gap REAL NOT NULL,
      average_current_density REAL NOT NULL,
      forming_accuracy REAL NOT NULL,
      material_removed REAL NOT NULL,
      tool_profile TEXT NOT NULL,
      workpiece_profile TEXT NOT NULL,
      bubble_data TEXT,
      params_snapshot TEXT NOT NULL,
      error_distribution TEXT,
      max_error REAL,
      max_error_position INTEGER,
      cavitation_factor REAL,
      field_enhancement TEXT,
      field_enhancement_max REAL,
      field_enhancement_avg REAL,
      forming_error_mean REAL,
      forming_error_rmse REAL,
      forming_error_stddev REAL,
      curvature_distribution TEXT,
      cavitation_intensity REAL,
      effective_voltage REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (process_params_id) REFERENCES process_params (id) ON DELETE SET NULL
    )
  `)
  
  db.all("PRAGMA table_info(snapshots)", (err, rows: any[]) => {
    if (err) return
    const columns = rows.map(r => r.name)
    
    const newColumns = [
      { name: 'error_distribution', type: 'TEXT' },
      { name: 'max_error', type: 'REAL' },
      { name: 'max_error_position', type: 'INTEGER' },
      { name: 'cavitation_factor', type: 'REAL' },
      { name: 'field_enhancement', type: 'TEXT' },
      { name: 'field_enhancement_max', type: 'REAL' },
      { name: 'field_enhancement_avg', type: 'REAL' },
      { name: 'forming_error_mean', type: 'REAL' },
      { name: 'forming_error_rmse', type: 'REAL' },
      { name: 'forming_error_stddev', type: 'REAL' },
      { name: 'curvature_distribution', type: 'TEXT' },
      { name: 'cavitation_intensity', type: 'REAL' },
      { name: 'effective_voltage', type: 'REAL' }
    ]
    
    newColumns.forEach(col => {
      if (!columns.includes(col.name)) {
        db.run(`ALTER TABLE snapshots ADD COLUMN ${col.name} ${col.type}`)
        console.log(`Added column ${col.name} to snapshots table`)
      }
    })
  })

  const defaultParams = {
    name: '默认工艺参数',
    voltage: 15,
    electrolyte_flow: 5,
    initial_gap: 0.5,
    tool_feed_rate: 0.01,
    electrolyte_conductivity: 200,
    faraday_constant: 96485,
    atomic_mass: 55.85,
    valence: 2,
    material_density: 7.87
  }

  db.get('SELECT COUNT(*) as count FROM process_params', (err, row: { count: number }) => {
    if (err) {
      console.error('Error checking params:', err)
      return
    }
    if (row.count === 0) {
      const stmt = db.prepare(`
        INSERT INTO process_params (
          name, voltage, electrolyte_flow, initial_gap, tool_feed_rate,
          electrolyte_conductivity, faraday_constant, atomic_mass, valence, material_density
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      stmt.run(
        defaultParams.name,
        defaultParams.voltage,
        defaultParams.electrolyte_flow,
        defaultParams.initial_gap,
        defaultParams.tool_feed_rate,
        defaultParams.electrolyte_conductivity,
        defaultParams.faraday_constant,
        defaultParams.atomic_mass,
        defaultParams.valence,
        defaultParams.material_density
      )
      stmt.finalize()
      console.log('Default process parameters inserted')
    }
  })
}

export default db
