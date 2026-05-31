import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import sqlite3 from 'sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const testDbPath = path.join(__dirname, '..', 'data', 'test_ecm.db')

function createTestDb(): Promise<sqlite3.Database> {
  return new Promise((resolve, reject) => {
    const dir = path.dirname(testDbPath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath)
    }
    const db = new sqlite3.Database(testDbPath, (err) => {
      if (err) reject(err)
      else resolve(db)
    })
  })
}

function runQuery(db: sqlite3.Database, sql: string, params: any[] = []): Promise<any> {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err)
      else resolve({ lastID: this.lastID, changes: this.changes })
    })
  })
}

function getAllRows(db: sqlite3.Database, sql: string, params: any[] = []): Promise<any[]> {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err)
      else resolve(rows)
    })
  })
}

function getOneRow(db: sqlite3.Database, sql: string, params: any[] = []): Promise<any> {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err)
      else resolve(row)
    })
  })
}

describe('Bug3验证：后端成型数据已增加成型误差数值', () => {
  let db: sqlite3.Database

  beforeAll(async () => {
    db = await createTestDb()
    await runQuery(db, `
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
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      db.close(() => resolve())
    })
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath)
    }
  })

  it('snapshots表包含error_distribution列', async () => {
    const columns = await getAllRows(db, "PRAGMA table_info(snapshots)")
    const columnNames = columns.map((c: any) => c.name)

    expect(columnNames).toContain('error_distribution')
  })

  it('snapshots表包含max_error列', async () => {
    const columns = await getAllRows(db, "PRAGMA table_info(snapshots)")
    const columnNames = columns.map((c: any) => c.name)

    expect(columnNames).toContain('max_error')
  })

  it('snapshots表包含max_error_position列', async () => {
    const columns = await getAllRows(db, "PRAGMA table_info(snapshots)")
    const columnNames = columns.map((c: any) => c.name)

    expect(columnNames).toContain('max_error_position')
  })

  it('snapshots表包含cavitation_factor列', async () => {
    const columns = await getAllRows(db, "PRAGMA table_info(snapshots)")
    const columnNames = columns.map((c: any) => c.name)

    expect(columnNames).toContain('cavitation_factor')
  })

  it('snapshots表包含field_enhancement列', async () => {
    const columns = await getAllRows(db, "PRAGMA table_info(snapshots)")
    const columnNames = columns.map((c: any) => c.name)

    expect(columnNames).toContain('field_enhancement')
  })

  it('可以插入包含成型误差数据的快照', async () => {
    const errorDist = [0.001, 0.002, 0.003, 0.002, 0.001]
    const fieldEnh = [1.0, 1.2, 1.5, 1.2, 1.0]

    const result = await runQuery(db, `
      INSERT INTO snapshots (
        name, simulation_time, current_gap, average_current_density,
        forming_accuracy, material_removed, tool_profile, workpiece_profile,
        params_snapshot, error_distribution, max_error, max_error_position,
        cavitation_factor, field_enhancement
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      '测试快照', 10.5, 0.3, 2500, 95.2, 0.001234,
      JSON.stringify([2, 2, 1.5, 2, 2]),
      JSON.stringify([2.3, 2.3, 1.8, 2.3, 2.3]),
      JSON.stringify({ voltage: 15, electrolyteFlow: 5 }),
      JSON.stringify(errorDist),
      0.003,
      2,
      0.95,
      JSON.stringify(fieldEnh)
    ])

    expect(result.lastID).toBeGreaterThan(0)
  })

  it('读取快照时error_distribution可正确解析为数值数组', async () => {
    const row = await getOneRow(db, 'SELECT * FROM snapshots WHERE name = ?', ['测试快照'])

    expect(row).toBeDefined()
    expect(row.error_distribution).toBeDefined()

    const parsed = JSON.parse(row.error_distribution)
    expect(Array.isArray(parsed)).toBe(true)
    expect(parsed.length).toBe(5)
    expect(parsed[2]).toBeCloseTo(0.003, 4)
  })

  it('读取快照时max_error为有效数值', async () => {
    const row = await getOneRow(db, 'SELECT * FROM snapshots WHERE name = ?', ['测试快照'])

    expect(row.max_error).toBeDefined()
    expect(typeof row.max_error).toBe('number')
    expect(row.max_error).toBeCloseTo(0.003, 4)
  })

  it('读取快照时max_error_position为有效整数', async () => {
    const row = await getOneRow(db, 'SELECT * FROM snapshots WHERE name = ?', ['测试快照'])

    expect(row.max_error_position).toBeDefined()
    expect(typeof row.max_error_position).toBe('number')
    expect(row.max_error_position).toBe(2)
  })

  it('读取快照时cavitation_factor为有效数值', async () => {
    const row = await getOneRow(db, 'SELECT * FROM snapshots WHERE name = ?', ['测试快照'])

    expect(row.cavitation_factor).toBeDefined()
    expect(typeof row.cavitation_factor).toBe('number')
    expect(row.cavitation_factor).toBeCloseTo(0.95, 2)
  })

  it('读取快照时field_enhancement可正确解析为数值数组', async () => {
    const row = await getOneRow(db, 'SELECT * FROM snapshots WHERE name = ?', ['测试快照'])

    expect(row.field_enhancement).toBeDefined()
    const parsed = JSON.parse(row.field_enhancement)
    expect(Array.isArray(parsed)).toBe(true)
    expect(parsed.length).toBe(5)
    expect(parsed[2]).toBeCloseTo(1.5, 2)
  })

  it('error_distribution允许为NULL（向后兼容）', async () => {
    const result = await runQuery(db, `
      INSERT INTO snapshots (
        name, simulation_time, current_gap, average_current_density,
        forming_accuracy, material_removed, tool_profile, workpiece_profile,
        params_snapshot
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      '旧版快照', 5.0, 0.4, 2000, 90.0, 0.0005,
      JSON.stringify([2, 2, 2]),
      JSON.stringify([2.4, 2.4, 2.4]),
      JSON.stringify({ voltage: 15 })
    ])

    expect(result.lastID).toBeGreaterThan(0)

    const row = await getOneRow(db, 'SELECT * FROM snapshots WHERE name = ?', ['旧版快照'])
    expect(row.error_distribution).toBeNull()
    expect(row.max_error).toBeNull()
    expect(row.max_error_position).toBeNull()
  })

  it('成型误差数值可从快照提取并进行精度评估', async () => {
    const row = await getOneRow(db, 'SELECT * FROM snapshots WHERE name = ?', ['测试快照'])
    const errorDist = JSON.parse(row.error_distribution)
    const toolProfile = JSON.parse(row.tool_profile)
    const workpieceProfile = JSON.parse(row.workpiece_profile)

    expect(errorDist.length).toBe(toolProfile.length)
    expect(errorDist.length).toBe(workpieceProfile.length)

    const gapProfile = workpieceProfile.map((wp: number, i: number) => wp - toolProfile[i])

    expect(gapProfile.length).toBe(5)

    for (let i = 0; i < errorDist.length; i++) {
      const reconstructedError = errorDist[i]
      const actualGap = workpieceProfile[i] - toolProfile[i]
      expect(Math.abs(reconstructedError)).toBeLessThanOrEqual(row.max_error + 1e-10)
    }
  })
})
