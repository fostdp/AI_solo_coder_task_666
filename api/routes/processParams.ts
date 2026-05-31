import express, { type Request, type Response } from 'express'
import sqlite3 from 'sqlite3'
import db from '../db.js'

const router = express.Router()

interface ProcessParams {
  id?: number
  name: string
  voltage: number
  electrolyte_flow: number
  initial_gap: number
  tool_feed_rate: number
  electrolyte_conductivity: number
  faraday_constant: number
  atomic_mass: number
  valence: number
  material_density: number
}

router.get('/', (req: Request, res: Response) => {
  db.all('SELECT * FROM process_params ORDER BY created_at DESC', (err, rows) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message })
    }
    res.json({ success: true, data: rows })
  })
})

router.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params
  db.get('SELECT * FROM process_params WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ success: false, error: err.message })
    }
    if (!row) {
      return res.status(404).json({ success: false, error: 'Process parameters not found' })
    }
    res.json({ success: true, data: row })
  })
})

router.post('/', (req: Request, res: Response) => {
  const params: ProcessParams = req.body
  const stmt = db.prepare(`
    INSERT INTO process_params (
      name, voltage, electrolyte_flow, initial_gap, tool_feed_rate,
      electrolyte_conductivity, faraday_constant, atomic_mass, valence, material_density
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  stmt.run(
    params.name,
    params.voltage,
    params.electrolyte_flow,
    params.initial_gap,
    params.tool_feed_rate,
    params.electrolyte_conductivity,
    params.faraday_constant,
    params.atomic_mass,
    params.valence,
    params.material_density,
    function (this: sqlite3.RunResult, err: Error | null) {
      if (err) {
        return res.status(500).json({ success: false, error: err.message })
      }
      res.status(201).json({
        success: true,
        data: { id: this.lastID, ...params }
      })
    }
  )
  stmt.finalize()
})

router.put('/:id', (req: Request, res: Response) => {
  const { id } = req.params
  const params: ProcessParams = req.body
  const stmt = db.prepare(`
    UPDATE process_params SET
      name = ?, voltage = ?, electrolyte_flow = ?, initial_gap = ?,
      tool_feed_rate = ?, electrolyte_conductivity = ?, faraday_constant = ?,
      atomic_mass = ?, valence = ?, material_density = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `)

  stmt.run(
    params.name,
    params.voltage,
    params.electrolyte_flow,
    params.initial_gap,
    params.tool_feed_rate,
    params.electrolyte_conductivity,
    params.faraday_constant,
    params.atomic_mass,
    params.valence,
    params.material_density,
    id,
    function (this: sqlite3.RunResult, err: Error | null) {
      if (err) {
        return res.status(500).json({ success: false, error: err.message })
      }
      if (this.changes === 0) {
        return res.status(404).json({ success: false, error: 'Process parameters not found' })
      }
      res.json({
        success: true,
        data: { id: Number(id), ...params }
      })
    }
  )
  stmt.finalize()
})

router.delete('/:id', (req: Request, res: Response) => {
  const { id } = req.params
  db.run('DELETE FROM process_params WHERE id = ?', [id], function (err) {
    if (err) {
      return res.status(500).json({ success: false, error: err.message })
    }
    if (this.changes === 0) {
      return res.status(404).json({ success: false, error: 'Process parameters not found' })
    }
    res.json({ success: true, message: 'Process parameters deleted successfully' })
  })
})

export default router
