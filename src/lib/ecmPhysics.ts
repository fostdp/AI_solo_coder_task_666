export interface ProcessParams {
  id?: number
  name: string
  voltage: number
  electrolyteFlow: number
  initialGap: number
  toolFeedRate: number
  electrolyteConductivity: number
  faradayConstant: number
  atomicMass: number
  valence: number
  materialDensity: number
}

export interface Bubble {
  x: number
  y: number
  radius: number
  vx: number
  vy: number
  birthTime: number
}

export interface FieldEnhancementData {
  values: number[]
  maxEnhancement: number
  maxEnhancementPosition: number
  averageEnhancement: number
  curvatureDistribution: number[]
}

export interface CavitationData {
  factors: number[]
  averageFactor: number
  minFactor: number
  cavitationZone: boolean[]
  intensity: number
}

export interface FormingErrorData {
  distribution: number[]
  maxError: number
  maxErrorPosition: number
  meanError: number
  rmse: number
  stdDev: number
}

export interface ElectricFieldResult {
  currentDensity: number[]
  averageCurrentDensity: number
  fieldEnhancement: FieldEnhancementData
  effectiveVoltage: number
}

export interface MassTransportResult {
  removalRates: number[]
  averageRemovalRate: number
  totalMaterialRemoved: number
}

export interface ECMModuleState {
  electricField: ElectricFieldResult | null
  massTransport: MassTransportResult | null
  cavitation: CavitationData | null
  formingError: FormingErrorData | null
}

export interface SimulationState {
  time: number
  currentGap: number
  currentDensity: number[]
  averageCurrentDensity: number
  formingAccuracy: number
  materialRemoved: number
  toolProfile: number[]
  workpieceProfile: number[]
  bubbles: Bubble[]
  params: ProcessParams
  moduleState: ECMModuleState
}

const DEFAULT_PARAMS: ProcessParams = {
  name: '默认参数',
  voltage: 15,
  electrolyteFlow: 5,
  initialGap: 0.5,
  toolFeedRate: 0.01,
  electrolyteConductivity: 200,
  faradayConstant: 96485,
  atomicMass: 55.85,
  valence: 2,
  materialDensity: 7.87
}

export function createDefaultParams(): ProcessParams {
  return { ...DEFAULT_PARAMS }
}

function createEmptyModuleState(): ECMModuleState {
  return {
    electricField: null,
    massTransport: null,
    cavitation: null,
    formingError: null
  }
}

export class ElectricFieldModule {
  private overpotential: number = 1.5
  private minEnhancement: number = 0.5
  private maxEnhancement: number = 3.0

  calculateFieldEnhancement(
    profile: number[],
    index: number,
    resolution: number,
    domainWidth: number
  ): number {
    if (resolution < 3) return 1.0

    const dx = domainWidth / resolution
    const i = Math.max(1, Math.min(index, resolution - 2))

    const y0 = profile[i - 1]
    const y1 = profile[i]
    const y2 = profile[i + 1]

    const d1 = (y1 - y0) / dx
    const d2 = (y2 - y1) / dx
    const curvature = (d2 - d1) / dx

    const curvatureEnhancement = 1.0 + Math.abs(curvature) * 0.5

    return Math.min(this.maxEnhancement, Math.max(this.minEnhancement, curvatureEnhancement))
  }

  calculateFieldEnhancementDistribution(
    profile: number[],
    resolution: number,
    domainWidth: number
  ): FieldEnhancementData {
    const values: number[] = []
    const curvatures: number[] = []
    let maxEnhancement = 0
    let maxEnhancementPosition = 0
    let totalEnhancement = 0

    const dx = domainWidth / resolution

    for (let i = 0; i < resolution; i++) {
      const fe = this.calculateFieldEnhancement(profile, i, resolution, domainWidth)
      values.push(fe)
      totalEnhancement += fe

      if (fe > maxEnhancement) {
        maxEnhancement = fe
        maxEnhancementPosition = i
      }

      const ci = Math.max(1, Math.min(i, resolution - 2))
      const y0 = profile[ci - 1]
      const y1 = profile[ci]
      const y2 = profile[ci + 1]
      const d1 = (y1 - y0) / dx
      const d2 = (y2 - y1) / dx
      curvatures.push((d2 - d1) / dx)
    }

    return {
      values,
      maxEnhancement,
      maxEnhancementPosition,
      averageEnhancement: totalEnhancement / resolution,
      curvatureDistribution: curvatures
    }
  }

  calculateSinglePointDensity(
    voltage: number,
    gap: number,
    conductivity: number,
    flowRate: number,
    cavitationFactor: number = 1.0,
    fieldEnhancement: number = 1.0
  ): number {
    const effectiveConductivity = conductivity * cavitationFactor
    const effectiveGap = gap * (1 + 0.1 * Math.exp(-flowRate / 2))
    const actualVoltage = Math.max(0, voltage - this.overpotential)
    const currentDensity = (effectiveConductivity * actualVoltage * fieldEnhancement) / effectiveGap
    return Math.max(0, currentDensity)
  }

  compute(
    params: ProcessParams,
    toolProfile: number[],
    workpieceProfile: number[],
    resolution: number,
    domainWidth: number,
    cavitationFactors: number[]
  ): ElectricFieldResult {
    const currentDensity: number[] = []
    let totalCurrentDensity = 0

    const fieldEnhancement = this.calculateFieldEnhancementDistribution(
      toolProfile, resolution, domainWidth
    )

    for (let i = 0; i < resolution; i++) {
      const gap = workpieceProfile[i] - toolProfile[i]
      const effectiveGap = Math.max(0.01, gap)

      const j = this.calculateSinglePointDensity(
        params.voltage,
        effectiveGap,
        params.electrolyteConductivity,
        params.electrolyteFlow,
        cavitationFactors[i],
        fieldEnhancement.values[i]
      )
      currentDensity.push(j)
      totalCurrentDensity += j
    }

    return {
      currentDensity,
      averageCurrentDensity: totalCurrentDensity / resolution,
      fieldEnhancement,
      effectiveVoltage: Math.max(0, params.voltage - this.overpotential)
    }
  }
}

export class CavitationModule {
  private criticalFlowRate: number = 15
  private criticalGap: number = 0.1
  private maxConductivityReduction: number = 0.4
  private minConductivityFactor: number = 0.6

  calculateCavitationFactor(flowRate: number, gap: number): number {
    const flowRatio = Math.max(0, flowRate - this.criticalFlowRate) / 10
    const gapRatio = Math.max(0, this.criticalGap - gap) / this.criticalGap

    const cavitationIntensity = flowRatio * (1 + gapRatio * 0.5)
    const conductivityReduction = cavitationIntensity * this.maxConductivityReduction

    return Math.max(this.minConductivityFactor, 1.0 - conductivityReduction)
  }

  compute(
    flowRate: number,
    toolProfile: number[],
    workpieceProfile: number[],
    resolution: number
  ): CavitationData {
    const factors: number[] = []
    const cavitationZone: boolean[] = []
    let totalFactor = 0
    let minFactor = 1.0
    let cavitationCount = 0

    for (let i = 0; i < resolution; i++) {
      const gap = workpieceProfile[i] - toolProfile[i]
      const effectiveGap = Math.max(0.01, gap)
      const factor = this.calculateCavitationFactor(flowRate, effectiveGap)

      factors.push(factor)
      totalFactor += factor

      if (factor < 1.0) {
        cavitationZone.push(true)
        cavitationCount++
      } else {
        cavitationZone.push(false)
      }

      if (factor < minFactor) {
        minFactor = factor
      }
    }

    return {
      factors,
      averageFactor: totalFactor / resolution,
      minFactor,
      cavitationZone,
      intensity: cavitationCount / resolution
    }
  }

  getBubbleGenerationMultiplier(flowRate: number): number {
    if (flowRate <= this.criticalFlowRate) return 1.0
    return 1 + (flowRate - this.criticalFlowRate) * 0.1
  }
}

export class MassTransportModule {
  calculateRemovalRate(
    currentDensity: number,
    atomicMass: number,
    valence: number,
    faradayConstant: number,
    density: number
  ): number {
    return (atomicMass * currentDensity) / (valence * faradayConstant * density)
  }

  compute(
    currentDensity: number[],
    params: ProcessParams,
    dt: number
  ): MassTransportResult {
    const removalRates: number[] = []
    let totalRate = 0

    for (const j of currentDensity) {
      const mrr = this.calculateRemovalRate(
        j,
        params.atomicMass,
        params.valence,
        params.faradayConstant,
        params.materialDensity
      )
      removalRates.push(mrr)
      totalRate += mrr
    }

    const n = currentDensity.length
    const totalRemoved = (totalRate / n) * dt

    return {
      removalRates,
      averageRemovalRate: totalRate / n,
      totalMaterialRemoved: totalRemoved
    }
  }

  calculateEquilibriumGap(
    voltage: number,
    feedRate: number,
    conductivity: number,
    atomicMass: number,
    valence: number,
    faradayConstant: number,
    density: number,
    flowRate: number
  ): number {
    const overpotential = 1.5
    const actualVoltage = Math.max(0, voltage - overpotential)
    const k = (atomicMass * conductivity) / (valence * faradayConstant * density)
    const flowFactor = 1 + 0.1 * Math.exp(-flowRate / 2)
    const equilibriumGap = (k * actualVoltage) / (feedRate * flowFactor)
    return Math.max(0.01, equilibriumGap)
  }
}

export class FormingAnalysisModule {
  compute(
    toolProfile: number[],
    workpieceProfile: number[],
    targetGap: number
  ): FormingErrorData {
    if (toolProfile.length !== workpieceProfile.length) {
      return {
        distribution: [],
        maxError: 0,
        maxErrorPosition: 0,
        meanError: 0,
        rmse: 0,
        stdDev: 0
      }
    }

    const n = toolProfile.length
    const distribution: number[] = []
    let sumError = 0
    let sumSquaredError = 0
    let maxError = 0
    let maxErrorPosition = 0

    for (let i = 0; i < n; i++) {
      const actualGap = workpieceProfile[i] - toolProfile[i]
      const error = actualGap - targetGap
      distribution.push(error)
      sumError += error
      sumSquaredError += error * error

      const absError = Math.abs(error)
      if (absError > maxError) {
        maxError = absError
        maxErrorPosition = i
      }
    }

    const meanError = sumError / n
    const rmse = Math.sqrt(sumSquaredError / n)

    let sumVariance = 0
    for (const error of distribution) {
      sumVariance += (error - meanError) ** 2
    }
    const stdDev = Math.sqrt(sumVariance / n)

    return {
      distribution,
      maxError,
      maxErrorPosition,
      meanError,
      rmse,
      stdDev
    }
  }

  calculateAccuracy(rmse: number): number {
    const accuracy = Math.max(0, 100 - rmse * 100)
    return Math.min(100, accuracy)
  }
}

export class BubbleDynamicsModule {
  generate(
    x: number,
    gapStartY: number,
    gapEndY: number,
    count: number,
    flowRate: number,
    currentTime: number
  ): Bubble[] {
    const bubbles: Bubble[] = []

    for (let i = 0; i < count; i++) {
      bubbles.push({
        x: x + (Math.random() - 0.5) * 0.8,
        y: gapStartY + Math.random() * (gapEndY - gapStartY),
        radius: 0.02 + Math.random() * 0.04,
        vx: flowRate * 0.5 + (Math.random() - 0.5) * 0.2,
        vy: (Math.random() - 0.5) * 0.1 + 0.05,
        birthTime: currentTime
      })
    }

    return bubbles
  }

  update(
    bubbles: Bubble[],
    dt: number,
    flowRate: number,
    domainWidth: number,
    maxBubbles: number = 200
  ): Bubble[] {
    return bubbles
      .map(bubble => {
        const buoyancyForce = 0.02
        const flowDrag = flowRate * 0.1

        return {
          ...bubble,
          vx: bubble.vx + flowDrag * dt,
          vy: bubble.vy + buoyancyForce * dt,
          x: bubble.x + bubble.vx * dt,
          y: bubble.y + bubble.vy * dt,
          radius: Math.min(0.1, bubble.radius + 0.001 * dt)
        }
      })
      .filter(bubble =>
        bubble.x > -0.5 &&
        bubble.x < domainWidth + 0.5 &&
        bubble.y < 10
      )
      .slice(-maxBubbles)
  }
}

export class ECMFramework {
  private electricField: ElectricFieldModule
  private cavitation: CavitationModule
  private massTransport: MassTransportModule
  private formingAnalysis: FormingAnalysisModule
  private bubbleDynamics: BubbleDynamicsModule

  constructor() {
    this.electricField = new ElectricFieldModule()
    this.cavitation = new CavitationModule()
    this.massTransport = new MassTransportModule()
    this.formingAnalysis = new FormingAnalysisModule()
    this.bubbleDynamics = new BubbleDynamicsModule()
  }

  getElectricFieldModule(): ElectricFieldModule {
    return this.electricField
  }

  getCavitationModule(): CavitationModule {
    return this.cavitation
  }

  getMassTransportModule(): MassTransportModule {
    return this.massTransport
  }

  getFormingAnalysisModule(): FormingAnalysisModule {
    return this.formingAnalysis
  }

  getBubbleDynamicsModule(): BubbleDynamicsModule {
    return this.bubbleDynamics
  }

  computeCavitation(
    params: ProcessParams,
    toolProfile: number[],
    workpieceProfile: number[],
    resolution: number
  ): CavitationData {
    return this.cavitation.compute(
      params.electrolyteFlow,
      toolProfile,
      workpieceProfile,
      resolution
    )
  }

  computeElectricField(
    params: ProcessParams,
    toolProfile: number[],
    workpieceProfile: number[],
    resolution: number,
    domainWidth: number,
    cavitationData: CavitationData
  ): ElectricFieldResult {
    return this.electricField.compute(
      params,
      toolProfile,
      workpieceProfile,
      resolution,
      domainWidth,
      cavitationData.factors
    )
  }

  computeMassTransport(
    currentDensity: number[],
    params: ProcessParams,
    dt: number
  ): MassTransportResult {
    return this.massTransport.compute(currentDensity, params, dt)
  }

  computeFormingAnalysis(
    toolProfile: number[],
    workpieceProfile: number[],
    targetGap: number
  ): FormingErrorData {
    return this.formingAnalysis.compute(toolProfile, workpieceProfile, targetGap)
  }

  step(
    state: SimulationState,
    dt: number,
    domainWidth: number,
    resolution: number
  ): SimulationState {
    const { params, toolProfile, workpieceProfile, bubbles, time, moduleState } = state

    const newToolProfile = toolProfile.map(y => y + params.toolFeedRate * dt)

    const cavitationData = this.computeCavitation(
      params, newToolProfile, workpieceProfile, resolution
    )

    const electricFieldResult = this.computeElectricField(
      params, newToolProfile, workpieceProfile, resolution, domainWidth, cavitationData
    )

    const massTransportResult = this.computeMassTransport(
      electricFieldResult.currentDensity, params, dt
    )

    const newWorkpieceProfile = workpieceProfile.map(
      (y, i) => y - massTransportResult.removalRates[i] * dt
    )

    const currentGap = newWorkpieceProfile.reduce(
      (sum, wp, i) => sum + (wp - newToolProfile[i]), 0
    ) / resolution

    const equilibriumGap = this.massTransport.calculateEquilibriumGap(
      params.voltage,
      params.toolFeedRate,
      params.electrolyteConductivity,
      params.atomicMass,
      params.valence,
      params.faradayConstant,
      params.materialDensity,
      params.electrolyteFlow
    )

    const formingErrorData = this.computeFormingAnalysis(
      newToolProfile, newWorkpieceProfile, equilibriumGap
    )

    const formingAccuracy = this.formingAnalysis.calculateAccuracy(formingErrorData.rmse)

    let bubbleGenerationRate = electricFieldResult.averageCurrentDensity * 0.001 * params.electrolyteFlow
    bubbleGenerationRate *= this.cavitation.getBubbleGenerationMultiplier(params.electrolyteFlow)

    let newBubbles = [...bubbles]

    if (Math.random() < bubbleGenerationRate * dt) {
      const numBubbles = Math.floor(Math.random() * 3) + 1
      for (let b = 0; b < numBubbles; b++) {
        const x = Math.random() * domainWidth
        const gapIdx = Math.floor((x / domainWidth) * resolution)
        const gapIdxClamped = Math.min(Math.max(0, gapIdx), resolution - 1)
        const gapStartY = newToolProfile[gapIdxClamped]
        const gapEndY = newWorkpieceProfile[gapIdxClamped]

        newBubbles.push(...this.bubbleDynamics.generate(
          x, gapStartY, gapEndY, 1, params.electrolyteFlow, time + dt
        ))
      }
    }

    newBubbles = this.bubbleDynamics.update(newBubbles, dt, params.electrolyteFlow, domainWidth)

    return {
      time: time + dt,
      currentGap,
      currentDensity: electricFieldResult.currentDensity,
      averageCurrentDensity: electricFieldResult.averageCurrentDensity,
      formingAccuracy,
      materialRemoved: state.materialRemoved + massTransportResult.totalMaterialRemoved,
      toolProfile: newToolProfile,
      workpieceProfile: newWorkpieceProfile,
      bubbles: newBubbles,
      params,
      moduleState: {
        electricField: electricFieldResult,
        massTransport: massTransportResult,
        cavitation: cavitationData,
        formingError: formingErrorData
      }
    }
  }
}

export const ecmFramework = new ECMFramework()

export function calculateFieldEnhancement(
  profile: number[],
  index: number,
  resolution: number,
  domainWidth: number
): number {
  return ecmFramework.getElectricFieldModule().calculateFieldEnhancement(
    profile, index, resolution, domainWidth
  )
}

export function calculateCavitationFactor(flowRate: number, gap: number): number {
  return ecmFramework.getCavitationModule().calculateCavitationFactor(flowRate, gap)
}

export function calculateCurrentDensity(
  voltage: number,
  gap: number,
  conductivity: number,
  flowRate: number,
  fieldEnhancement: number = 1.0
): number {
  const cavitationFactor = calculateCavitationFactor(flowRate, gap)
  return ecmFramework.getElectricFieldModule().calculateSinglePointDensity(
    voltage, gap, conductivity, flowRate, cavitationFactor, fieldEnhancement
  )
}

export function calculateMaterialRemovalRate(
  currentDensity: number,
  atomicMass: number,
  valence: number,
  faradayConstant: number,
  density: number
): number {
  return ecmFramework.getMassTransportModule().calculateRemovalRate(
    currentDensity, atomicMass, valence, faradayConstant, density
  )
}

export function calculateEquilibriumGap(
  voltage: number,
  feedRate: number,
  conductivity: number,
  atomicMass: number,
  valence: number,
  faradayConstant: number,
  density: number,
  flowRate: number
): number {
  return ecmFramework.getMassTransportModule().calculateEquilibriumGap(
    voltage, feedRate, conductivity, atomicMass, valence, faradayConstant, density, flowRate
  )
}

export function calculateFormingAccuracy(
  toolProfile: number[],
  workpieceProfile: number[],
  targetGap: number
): { accuracy: number; errorDistribution: number[]; maxError: number; maxErrorPosition: number } {
  const errorData = ecmFramework.getFormingAnalysisModule().compute(
    toolProfile, workpieceProfile, targetGap
  )
  const accuracy = ecmFramework.getFormingAnalysisModule().calculateAccuracy(errorData.rmse)
  return {
    accuracy,
    errorDistribution: errorData.distribution,
    maxError: errorData.maxError,
    maxErrorPosition: errorData.maxErrorPosition
  }
}

export function generateBubbles(
  x: number,
  gapStartY: number,
  gapEndY: number,
  count: number,
  flowRate: number,
  currentTime: number
): Bubble[] {
  return ecmFramework.getBubbleDynamicsModule().generate(
    x, gapStartY, gapEndY, count, flowRate, currentTime
  )
}

export function updateBubbles(
  bubbles: Bubble[],
  dt: number,
  flowRate: number,
  domainWidth: number
): Bubble[] {
  return ecmFramework.getBubbleDynamicsModule().update(bubbles, dt, flowRate, domainWidth)
}

export function simulateStep(
  state: SimulationState,
  dt: number,
  domainWidth: number,
  resolution: number
): SimulationState {
  return ecmFramework.step(state, dt, domainWidth, resolution)
}

export function createInitialState(
  params: ProcessParams,
  domainWidth: number = 10,
  resolution: number = 200
): SimulationState {
  const toolProfile: number[] = []
  const workpieceProfile: number[] = []

  const center = domainWidth / 2
  const toolWidth = domainWidth * 0.6

  for (let i = 0; i < resolution; i++) {
    const x = (i / resolution) * domainWidth
    const distFromCenter = Math.abs(x - center)

    let toolY: number
    if (distFromCenter < toolWidth / 2) {
      const normalizedDist = distFromCenter / (toolWidth / 2)
      toolY = 2 - 0.5 * (1 + Math.cos(normalizedDist * Math.PI))
    } else {
      toolY = 2
    }

    toolProfile.push(toolY)
    workpieceProfile.push(toolY + params.initialGap)
  }

  const moduleState = createEmptyModuleState()
  moduleState.cavitation = {
    factors: new Array(resolution).fill(1.0),
    averageFactor: 1.0,
    minFactor: 1.0,
    cavitationZone: new Array(resolution).fill(false),
    intensity: 0
  }
  moduleState.electricField = {
    currentDensity: new Array(resolution).fill(0),
    averageCurrentDensity: 0,
    fieldEnhancement: {
      values: new Array(resolution).fill(1.0),
      maxEnhancement: 1.0,
      maxEnhancementPosition: 0,
      averageEnhancement: 1.0,
      curvatureDistribution: new Array(resolution).fill(0)
    },
    effectiveVoltage: 0
  }
  moduleState.formingError = {
    distribution: new Array(resolution).fill(0),
    maxError: 0,
    maxErrorPosition: 0,
    meanError: 0,
    rmse: 0,
    stdDev: 0
  }
  moduleState.massTransport = {
    removalRates: new Array(resolution).fill(0),
    averageRemovalRate: 0,
    totalMaterialRemoved: 0
  }

  return {
    time: 0,
    currentGap: params.initialGap,
    currentDensity: new Array(resolution).fill(0),
    averageCurrentDensity: 0,
    formingAccuracy: 100,
    materialRemoved: 0,
    toolProfile,
    workpieceProfile,
    bubbles: [],
    params: { ...params },
    moduleState
  }
}
