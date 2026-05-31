import {
  createDefaultParams,
  createInitialState,
  ecmFramework,
  type ProcessParams
} from '../../src/lib/ecmPhysics'

export interface OptimizationTarget {
  targetAccuracy?: number
  targetGap?: number
  maxMRR?: number
  minAccuracy?: number
}

export interface OptimizationConstraints {
  voltageRange: [number, number]
  flowRateRange: [number, number]
  feedRateRange: [number, number]
  maxIterations?: number
  tolerance?: number
}

export interface OptimizationResult {
  params: ProcessParams
  predictedAccuracy: number
  predictedGap: number
  predictedMRR: number
  iterations: number
  converged: boolean
  score: number
}

export interface PredictionResult {
  predictedAccuracy: number
  predictedGap: number
  predictedMRR: number
  predictedCavitation: number
  predictedFieldEnhancementMax: number
  voltage: number
  flowRate: number
  feedRate: number
  conductivity: number
}

class ECMPredictionModel {
  private baselineParams: ProcessParams = createDefaultParams()

  predict(params: ProcessParams): PredictionResult {
    const conductivity = params.electrolyteConductivity
    const voltage = params.voltage
    const flowRate = params.electrolyteFlow
    const feedRate = params.toolFeedRate
    const initialGap = params.initialGap

    const overpotential = 1.5
    const effectiveVoltage = Math.max(0, voltage - overpotential)

    const equilibriumGap = (
      (params.atomicMass * conductivity * effectiveVoltage) /
      (params.valence * params.faradayConstant * params.materialDensity * feedRate *
        (1 + 0.1 * Math.exp(-flowRate / 2)))
    )

    const gap = Math.max(0.01, equilibriumGap)

    const cavitationFactor = this.calculateCavitationFactor(flowRate, gap)
    const fieldEnhancement = this.estimateMaxFieldEnhancement()

    const currentDensity = (conductivity * effectiveVoltage * fieldEnhancement * cavitationFactor) / gap

    const mrr = (params.atomicMass * currentDensity) /
      (params.valence * params.faradayConstant * params.materialDensity)

    const gapError = Math.abs(gap - equilibriumGap) / equilibriumGap
    const cavitationPenalty = (1 - cavitationFactor) * 0.3
    const feedRatePenalty = feedRate > 0.02 ? (feedRate - 0.02) * 10 : 0

    const accuracyScore = Math.max(0, 100 - gapError * 500 - cavitationPenalty * 100 - feedRatePenalty)
    const predictedAccuracy = Math.min(100, accuracyScore)

    return {
      predictedAccuracy,
      predictedGap: gap,
      predictedMRR: mrr,
      predictedCavitation: cavitationFactor,
      predictedFieldEnhancementMax: fieldEnhancement,
      voltage,
      flowRate,
      feedRate,
      conductivity
    }
  }

  private calculateCavitationFactor(flowRate: number, gap: number): number {
    const criticalFlowRate = 15
    const criticalGap = 0.1

    const flowRatio = Math.max(0, flowRate - criticalFlowRate) / 10
    const gapRatio = Math.max(0, criticalGap - gap) / criticalGap

    const cavitationIntensity = flowRatio * (1 + gapRatio * 0.5)
    const conductivityReduction = cavitationIntensity * 0.4

    return Math.max(0.6, 1.0 - conductivityReduction)
  }

  private estimateMaxFieldEnhancement(): number {
    return 1.3
  }

  generateVICurve(
    params: ProcessParams,
    voltageRange: [number, number] = [5, 25],
    points: number = 20
  ): { voltage: number; currentDensity: number; gap: number }[] {
    const results: { voltage: number; currentDensity: number; gap: number }[] = []
    const step = (voltageRange[1] - voltageRange[0]) / (points - 1)

    for (let i = 0; i < points; i++) {
      const voltage = voltageRange[0] + i * step
      const testParams = { ...params, voltage }
      const prediction = this.predict(testParams)
      results.push({
        voltage,
        currentDensity: this.estimateCurrentDensity(testParams, prediction.predictedGap),
        gap: prediction.predictedGap
      })
    }

    return results
  }

  private estimateCurrentDensity(params: ProcessParams, gap: number): number {
    const overpotential = 1.5
    const effectiveVoltage = Math.max(0, params.voltage - overpotential)
    const cavitationFactor = this.calculateCavitationFactor(params.electrolyteFlow, gap)
    return (params.electrolyteConductivity * effectiveVoltage * cavitationFactor) / gap
  }
}

class ECMOptimizationEngine {
  private predictionModel: ECMPredictionModel = new ECMPredictionModel()

  optimize(
    baseParams: ProcessParams,
    target: OptimizationTarget,
    constraints: OptimizationConstraints
  ): OptimizationResult {
    const maxIterations = constraints.maxIterations ?? 100
    const tolerance = constraints.tolerance ?? 0.01

    let bestParams = { ...baseParams }
    let bestScore = -Infinity
    let bestPrediction = this.predictionModel.predict(bestParams)
    let iterations = 0
    let converged = false

    const stepSizes = {
      voltage: 0.5,
      flowRate: 0.5,
      feedRate: 0.001
    }

    for (let iter = 0; iter < maxIterations; iter++) {
      iterations = iter + 1
      let improved = false

      const paramSetters: Array<{
        param: keyof Pick<ProcessParams, 'voltage' | 'electrolyteFlow' | 'toolFeedRate'>
        range: [number, number]
        step: number
      }> = [
        { param: 'voltage', range: constraints.voltageRange, step: stepSizes.voltage },
        { param: 'electrolyteFlow', range: constraints.flowRateRange, step: stepSizes.flowRate },
        { param: 'toolFeedRate', range: constraints.feedRateRange, step: stepSizes.feedRate }
      ]

      for (const { param, range, step } of paramSetters) {
        for (const direction of [-1, 1]) {
          const testParams = { ...bestParams }
          testParams[param] = Math.max(range[0], Math.min(range[1], bestParams[param] + direction * step))

          if (Math.abs(testParams[param] - bestParams[param]) < tolerance) continue

          const prediction = this.predictionModel.predict(testParams)
          const score = this.calculateScore(prediction, target)

          if (score > bestScore) {
            bestScore = score
            bestParams = testParams
            bestPrediction = prediction
            improved = true
          }
        }
      }

      if (!improved) {
        converged = true
        break
      }
    }

    return {
      params: bestParams,
      predictedAccuracy: bestPrediction.predictedAccuracy,
      predictedGap: bestPrediction.predictedGap,
      predictedMRR: bestPrediction.predictedMRR,
      iterations,
      converged,
      score: bestScore
    }
  }

  private calculateScore(prediction: PredictionResult, target: OptimizationTarget): number {
    let score = 0
    const weights = {
      accuracy: 2.0,
      gap: 1.0,
      mrr: 0.5
    }

    if (target.targetAccuracy !== undefined) {
      const accuracyDiff = Math.abs(prediction.predictedAccuracy - target.targetAccuracy)
      score += weights.accuracy * (100 - accuracyDiff)
    } else if (target.minAccuracy !== undefined) {
      if (prediction.predictedAccuracy >= target.minAccuracy) {
        score += weights.accuracy * prediction.predictedAccuracy
      } else {
        score -= 1000
      }
    } else {
      score += weights.accuracy * prediction.predictedAccuracy
    }

    if (target.targetGap !== undefined) {
      const gapDiff = Math.abs(prediction.predictedGap - target.targetGap)
      score += weights.gap * (1 - gapDiff * 10)
    }

    if (target.maxMRR !== undefined) {
      if (prediction.predictedMRR <= target.maxMRR) {
        score += weights.mrr * (prediction.predictedMRR / target.maxMRR)
      } else {
        score -= 100
      }
    }

    return score
  }

  optimizeAccuracyFirst(baseParams: ProcessParams): OptimizationResult {
    return this.optimize(
      baseParams,
      { minAccuracy: 90 },
      {
        voltageRange: [10, 25],
        flowRateRange: [5, 20],
        feedRateRange: [0.005, 0.02],
        maxIterations: 100
      }
    )
  }

  optimizeMRRFirst(baseParams: ProcessParams): OptimizationResult {
    return this.optimize(
      baseParams,
      { minAccuracy: 75 },
      {
        voltageRange: [15, 30],
        flowRateRange: [8, 25],
        feedRateRange: [0.01, 0.03],
        maxIterations: 100
      }
    )
  }

  optimizeGap(baseParams: ProcessParams, targetGap: number): OptimizationResult {
    return this.optimize(
      baseParams,
      { targetGap, minAccuracy: 80 },
      {
        voltageRange: [10, 25],
        flowRateRange: [5, 20],
        feedRateRange: [0.005, 0.02],
        maxIterations: 100
      }
    )
  }
}

export const predictionModel = new ECMPredictionModel()
export const optimizationEngine = new ECMOptimizationEngine()

export function runSimulationToSteadyState(params: ProcessParams, maxSteps: number = 500): {
  finalState: any
  accuracy: number
  gap: number
  mrr: number
} {
  const domainWidth = 10
  const resolution = 50
  const dt = 0.016
  let state = createInitialState(params, domainWidth, resolution)
  let prevGap = state.currentGap
  let finalMRR = 0

  for (let i = 0; i < maxSteps; i++) {
    state = ecmFramework.step(state, dt, domainWidth, resolution)
    if (i > 50 && Math.abs(state.currentGap - prevGap) < 0.001) {
      break
    }
    prevGap = state.currentGap
    finalMRR = state.materialRemoved / ((i + 1) * dt)
  }

  return {
    finalState: state,
    accuracy: state.formingAccuracy,
    gap: state.currentGap,
    mrr: finalMRR
  }
}
