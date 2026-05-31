import express, { type Request, type Response } from 'express'
import sqlite3 from 'sqlite3'
import db from '../db.js'

const router = express.Router()

interface Snapshot {
  id?: number
  name: string
  process_params_id?: number | null
  simulation_time: number
  current_gap: number
  average_current_density: number
  forming_accuracy: number
  material_removed: number
  tool_profile: number[]
  workpiece_profile: number[]
  bubble_data?: { x: number; y: number; radius: number }[]
  params_snapshot: any
  error_distribution?: number[]
  max_error?: number
  max_error_position?: number
  cavitation_factor?: number
  field_enhancement?: number[]
  field_enhancement_max?: number
  field_enhancement_avg?: number
  forming_error_mean?: number
  forming_error_rmse?: number
  forming_error_stddev?: number
  curvature_distribution?: number[]
  cavitation_intensity?: number
  effective_voltage?: number
}

router.get('/', (req: Request, res: Response) => {
  const { process_params_id } = req.query
  let query = 'SELECT * FROM snapshots'
  let params: any[] = []

  if (process_params_id) {
    query += ' WHERE process_params_id = ?'
    params.push(process_params_id)
  }

  query += ' ORDER BY created_at DESC'

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message })
    }
    const parsedRows = rows.map((row: any) => ({
      ...row,
      tool_profile: JSON.parse(row.tool_profile),
      workpiece_profile: JSON.parse(row.workpiece_profile),
      bubble_data: row.bubble_data ? JSON.parse(row.bubble_data) : null,
      params_snapshot: JSON.parse(row.params_snapshot),
      error_distribution: row.error_distribution ? JSON.parse(row.error_distribution) : null,
      field_enhancement: row.field_enhancement ? JSON.parse(row.field_enhancement) : null,
      curvature_distribution: row.curvature_distribution ? JSON.parse(row.curvature_distribution) : null
    }))
    res.json({ success: true, data: parsedRows })
  })
})

router.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params
  db.get('SELECT * FROM snapshots WHERE id = ?', [id], (err, row: any) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message })
    }
    if (!row) {
      return res.status(404).json({ success: false, error: 'Snapshot not found' })
    }
    const parsedRow = {
      ...row,
      tool_profile: JSON.parse(row.tool_profile),
      workpiece_profile: JSON.parse(row.workpiece_profile),
      bubble_data: row.bubble_data ? JSON.parse(row.bubble_data) : null,
      params_snapshot: JSON.parse(row.params_snapshot),
      error_distribution: row.error_distribution ? JSON.parse(row.error_distribution) : null,
      field_enhancement: row.field_enhancement ? JSON.parse(row.field_enhancement) : null,
      curvature_distribution: row.curvature_distribution ? JSON.parse(row.curvature_distribution) : null
    }
    res.json({ success: true, data: parsedRow })
  })
})

router.post('/', (req: Request, res: Response) => {
  const snapshot: Snapshot = req.body
  const stmt = db.prepare(`
    INSERT INTO snapshots (
      name, process_params_id, simulation_time, current_gap,
      average_current_density, forming_accuracy, material_removed,
      tool_profile, workpiece_profile, bubble_data, params_snapshot,
      error_distribution, max_error, max_error_position, cavitation_factor,
      field_enhancement, field_enhancement_max, field_enhancement_avg,
      forming_error_mean, forming_error_rmse, forming_error_stddev,
      curvature_distribution, cavitation_intensity, effective_voltage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  stmt.run(
    snapshot.name,
    snapshot.process_params_id ?? null,
    snapshot.simulation_time,
    snapshot.current_gap,
    snapshot.average_current_density,
    snapshot.forming_accuracy,
    snapshot.material_removed,
    JSON.stringify(snapshot.tool_profile),
    JSON.stringify(snapshot.workpiece_profile),
    snapshot.bubble_data ? JSON.stringify(snapshot.bubble_data) : null,
    JSON.stringify(snapshot.params_snapshot),
    snapshot.error_distribution ? JSON.stringify(snapshot.error_distribution) : null,
    snapshot.max_error ?? null,
    snapshot.max_error_position ?? null,
    snapshot.cavitation_factor ?? null,
    snapshot.field_enhancement ? JSON.stringify(snapshot.field_enhancement) : null,
    snapshot.field_enhancement_max ?? null,
    snapshot.field_enhancement_avg ?? null,
    snapshot.forming_error_mean ?? null,
    snapshot.forming_error_rmse ?? null,
    snapshot.forming_error_stddev ?? null,
    snapshot.curvature_distribution ? JSON.stringify(snapshot.curvature_distribution) : null,
    snapshot.cavitation_intensity ?? null,
    snapshot.effective_voltage ?? null,
    function (this: sqlite3.RunResult, err: Error | null) {
      if (err) {
        return res.status(500).json({ success: false, error: err.message })
      }
      res.status(201).json({
        success: true,
        data: { id: this.lastID, ...snapshot }
      })
    }
  )
  stmt.finalize()
})

router.delete('/:id', (req: Request, res: Response) => {
  const { id } = req.params
  db.run('DELETE FROM snapshots WHERE id = ?', [id], function (err) {
    if (err) {
      return res.status(500).json({ success: false, error: err.message })
    }
    if (this.changes === 0) {
      return res.status(404).json({ success: false, error: 'Snapshot not found' })
    }
    res.json({ success: true, message: 'Snapshot deleted successfully' })
  })
})

export default router
