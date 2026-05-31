import express from 'express'
import type { Request, Response } from 'express'
import {
  optimizationEngine,
  predictionModel,
  type OptimizationTarget,
  type OptimizationConstraints
} from '../lib/ecmOptimizer.js'
import { createDefaultParams, type ProcessParams } from '../../src/lib/ecmPhysics.js'

const router = express.Router()

interface OptimizeRequest {
  baseParams?: Partial<ProcessParams>
  target?: OptimizationTarget
  constraints?: OptimizationConstraints
  mode?: 'accuracy' | 'mrr' | 'gap'
  targetGap?: number
}

interface PredictRequest {
  params: ProcessParams
}

router.post('/predict', (req: Request, res: Response) => {
  try {
    const { params }: PredictRequest = req.body

    if (!params) {
      return res.status(400).json({
        success: false,
        error: 'Params are required'
      })
    }

    const result = predictionModel.predict(params)

    res.json({
      success: true,
      data: result
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    })
  }
})

router.post('/predict/vi-curve', (req: Request, res: Response) => {
  try {
    const { params, voltageRange = [5, 25], points = 20 } = req.body

    const baseParams: ProcessParams = params || createDefaultParams()
    const curveData = predictionModel.generateVICurve(
      baseParams,
      voltageRange as [number, number],
      points
    )

    res.json({
      success: true,
      data: curveData
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    })
  }
})

router.post('/optimize', (req: Request, res: Response) => {
  try {
    const { baseParams, target, constraints, mode, targetGap }: OptimizeRequest = req.body

    const params: ProcessParams = {
      ...createDefaultParams(),
      ...baseParams
    }

    let result

    if (mode === 'accuracy') {
      result = optimizationEngine.optimizeAccuracyFirst(params)
    } else if (mode === 'mrr') {
      result = optimizationEngine.optimizeMRRFirst(params)
    } else if (mode === 'gap' && targetGap !== undefined) {
      result = optimizationEngine.optimizeGap(params, targetGap)
    } else if (target && constraints) {
      result = optimizationEngine.optimize(params, target, constraints)
    } else {
      result = optimizationEngine.optimizeAccuracyFirst(params)
    }

    res.json({
      success: true,
      data: {
        optimizedParams: result.params,
        predictions: {
          accuracy: result.predictedAccuracy,
          gap: result.predictedGap,
          mrr: result.predictedMRR
        },
        optimization: {
          iterations: result.iterations,
          converged: result.converged,
          score: result.score
        }
      }
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    })
  }
})

router.post('/optimize/accuracy', (req: Request, res: Response) => {
  try {
    const { baseParams } = req.body
    const params: ProcessParams = {
      ...createDefaultParams(),
      ...baseParams
    }

    const result = optimizationEngine.optimizeAccuracyFirst(params)

    res.json({
      success: true,
      data: {
        optimizedParams: result.params,
        predictions: {
          accuracy: result.predictedAccuracy,
          gap: result.predictedGap,
          mrr: result.predictedMRR
        },
        iterations: result.iterations,
        converged: result.converged
      }
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    })
  }
})

router.post('/optimize/mrr', (req: Request, res: Response) => {
  try {
    const { baseParams } = req.body
    const params: ProcessParams = {
      ...createDefaultParams(),
      ...baseParams
    }

    const result = optimizationEngine.optimizeMRRFirst(params)

    res.json({
      success: true,
      data: {
        optimizedParams: result.params,
        predictions: {
          accuracy: result.predictedAccuracy,
          gap: result.predictedGap,
          mrr: result.predictedMRR
        },
        iterations: result.iterations,
        converged: result.converged
      }
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    })
  }
})

router.post('/compare', (req: Request, res: Response) => {
  try {
    const { snapshots } = req.body

    if (!snapshots || !Array.isArray(snapshots) || snapshots.length < 2) {
      return res.status(400).json({
        success: false,
        error: 'At least 2 snapshots are required for comparison'
      })
    }

    const comparison = {
      count: snapshots.length,
      metrics: snapshots.map((s: any) => ({
        name: s.name,
        time: s.simulation_time,
        accuracy: s.forming_accuracy,
        gap: s.current_gap,
        maxError: s.max_error || 0,
        cavitation: s.cavitation_factor || 1,
        voltage: s.params_snapshot?.voltage || 15,
        flowRate: s.params_snapshot?.electrolyte_flow || 5
      })),
      bestAccuracy: snapshots.reduce((best: any, s: any) =>
        (!best || s.forming_accuracy > best.forming_accuracy) ? s : best, null),
      smallestGap: snapshots.reduce((best: any, s: any) =>
        (!best || s.current_gap < best.current_gap) ? s : best, null)
    }

    res.json({
      success: true,
      data: comparison
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message
    })
  }
})

export default router
