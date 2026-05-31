import type { ProcessParams, SimulationState } from './ecmPhysics'

export interface SnapshotDataDb {
  id: number
  name: string
  process_params_id: number | null
  simulation_time: number
  current_gap: number
  average_current_density: number
  forming_accuracy: number
  material_removed: number
  tool_profile: number[]
  workpiece_profile: number[]
  bubble_data: { x: number; y: number; radius: number }[] | null
  params_snapshot: ProcessParamsDb
  error_distribution: number[] | null
  max_error: number | null
  max_error_position: number | null
  cavitation_factor: number | null
  field_enhancement: number[] | null
  field_enhancement_max: number | null
  field_enhancement_avg: number | null
  forming_error_mean: number | null
  forming_error_rmse: number | null
  forming_error_stddev: number | null
  curvature_distribution: number[] | null
  cavitation_intensity: number | null
  effective_voltage: number | null
  created_at: string
}

export interface SnapshotData {
  id: number
  name: string
  process_params_id: number | null
  simulation_time: number
  current_gap: number
  average_current_density: number
  forming_accuracy: number
  material_removed: number
  tool_profile: number[]
  workpiece_profile: number[]
  bubble_data: { x: number; y: number; radius: number }[] | null
  params_snapshot: ProcessParams
  errorDistribution: number[] | null
  maxError: number | null
  maxErrorPosition: number | null
  cavitationFactor: number | null
  fieldEnhancement: number[] | null
  fieldEnhancementMax: number | null
  fieldEnhancementAvg: number | null
  formingErrorMean: number | null
  formingErrorRmse: number | null
  formingErrorStddev: number | null
  curvatureDistribution: number[] | null
  cavitationIntensity: number | null
  effectiveVoltage: number | null
  created_at: string
}

interface ProcessParamsDb {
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

const API_BASE = '/api'

async function request<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  return response.json()
}

function convertDbToParams(db: ProcessParamsDb): ProcessParams {
  return {
    id: db.id,
    name: db.name,
    voltage: db.voltage,
    electrolyteFlow: db.electrolyte_flow,
    initialGap: db.initial_gap,
    toolFeedRate: db.tool_feed_rate,
    electrolyteConductivity: db.electrolyte_conductivity,
    faradayConstant: db.faraday_constant,
    atomicMass: db.atomic_mass,
    valence: db.valence,
    materialDensity: db.material_density
  }
}

function convertParamsToDb(params: ProcessParams): ProcessParamsDb {
  return {
    id: params.id,
    name: params.name,
    voltage: params.voltage,
    electrolyte_flow: params.electrolyteFlow,
    initial_gap: params.initialGap,
    tool_feed_rate: params.toolFeedRate,
    electrolyte_conductivity: params.electrolyteConductivity,
    faraday_constant: params.faradayConstant,
    atomic_mass: params.atomicMass,
    valence: params.valence,
    material_density: params.materialDensity
  }
}

function convertDbToSnapshot(db: SnapshotDataDb): SnapshotData {
  return {
    id: db.id,
    name: db.name,
    process_params_id: db.process_params_id,
    simulation_time: db.simulation_time,
    current_gap: db.current_gap,
    average_current_density: db.average_current_density,
    forming_accuracy: db.forming_accuracy,
    material_removed: db.material_removed,
    tool_profile: db.tool_profile,
    workpiece_profile: db.workpiece_profile,
    bubble_data: db.bubble_data,
    params_snapshot: convertDbToParams(db.params_snapshot),
    errorDistribution: db.error_distribution,
    maxError: db.max_error,
    maxErrorPosition: db.max_error_position,
    cavitationFactor: db.cavitation_factor,
    fieldEnhancement: db.field_enhancement,
    fieldEnhancementMax: db.field_enhancement_max,
    fieldEnhancementAvg: db.field_enhancement_avg,
    formingErrorMean: db.forming_error_mean,
    formingErrorRmse: db.forming_error_rmse,
    formingErrorStddev: db.forming_error_stddev,
    curvatureDistribution: db.curvature_distribution,
    cavitationIntensity: db.cavitation_intensity,
    effectiveVoltage: db.effective_voltage,
    created_at: db.created_at
  }
}

export async function getProcessParams(): Promise<ProcessParams[]> {
  const result = await request<{ success: boolean; data: ProcessParamsDb[] }>('/process-params')
  return result.data.map(convertDbToParams)
}

export async function createProcessParams(params: ProcessParams): Promise<ProcessParams> {
  const body = convertParamsToDb(params)

  const result = await request<{ success: boolean; data: ProcessParamsDb }>('/process-params', {
    method: 'POST',
    body: JSON.stringify(body)
  })

  return convertDbToParams(result.data)
}

export async function updateProcessParams(params: ProcessParams): Promise<ProcessParams> {
  const body = convertParamsToDb(params)

  const result = await request<{ success: boolean; data: ProcessParamsDb }>(`/process-params/${params.id}`, {
    method: 'PUT',
    body: JSON.stringify(body)
  })

  return convertDbToParams(result.data)
}

export async function deleteProcessParams(id: number): Promise<void> {
  await request(`/process-params/${id}`, {
    method: 'DELETE'
  })
}

export async function getSnapshots(processParamsId?: number): Promise<SnapshotData[]> {
  const url = processParamsId
    ? `/snapshots?process_params_id=${processParamsId}`
    : '/snapshots'
  const result = await request<{ success: boolean; data: SnapshotDataDb[] }>(url)
  return result.data.map(convertDbToSnapshot)
}

export async function createSnapshot(
  name: string,
  state: SimulationState,
  processParamsId?: number
): Promise<SnapshotData> {
  const moduleState = state.moduleState
  const electricField = moduleState.electricField
  const cavitation = moduleState.cavitation
  const formingError = moduleState.formingError

  const body = {
    name,
    process_params_id: processParamsId ?? null,
    simulation_time: state.time,
    current_gap: state.currentGap,
    average_current_density: state.averageCurrentDensity,
    forming_accuracy: state.formingAccuracy,
    material_removed: state.materialRemoved,
    tool_profile: state.toolProfile,
    workpiece_profile: state.workpieceProfile,
    bubble_data: state.bubbles.map(b => ({ x: b.x, y: b.y, radius: b.radius })),
    params_snapshot: convertParamsToDb(state.params),
    error_distribution: formingError?.distribution,
    max_error: formingError?.maxError,
    max_error_position: formingError?.maxErrorPosition,
    cavitation_factor: cavitation?.averageFactor,
    field_enhancement: electricField?.fieldEnhancement.values,
    field_enhancement_max: electricField?.fieldEnhancement.maxEnhancement,
    field_enhancement_avg: electricField?.fieldEnhancement.averageEnhancement,
    forming_error_mean: formingError?.meanError,
    forming_error_rmse: formingError?.rmse,
    forming_error_stddev: formingError?.stdDev,
    curvature_distribution: electricField?.fieldEnhancement.curvatureDistribution,
    cavitation_intensity: cavitation?.intensity,
    effective_voltage: electricField?.effectiveVoltage
  }

  const result = await request<{ success: boolean; data: SnapshotDataDb }>('/snapshots', {
    method: 'POST',
    body: JSON.stringify(body)
  })

  return convertDbToSnapshot(result.data)
}

export async function deleteSnapshot(id: number): Promise<void> {
  await request(`/snapshots/${id}`, {
    method: 'DELETE'
  })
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

export interface VICurvePoint {
  voltage: number
  currentDensity: number
  gap: number
}

export interface OptimizationResult {
  optimizedParams: ProcessParams
  predictions: {
    accuracy: number
    gap: number
    mrr: number
  }
  optimization: {
    iterations: number
    converged: boolean
    score: number
  }
}

export interface ProfileComparison {
  count: number
  metrics: Array<{
    name: string
    time: number
    accuracy: number
    gap: number
    maxError: number
    cavitation: number
    voltage: number
    flowRate: number
  }>
  bestAccuracy: SnapshotData | null
  smallestGap: SnapshotData | null
}

export async function predictPerformance(params: ProcessParams): Promise<PredictionResult> {
  const result = await request<{ success: boolean; data: PredictionResult }>('/optimization/predict', {
    method: 'POST',
    body: JSON.stringify({ params })
  })
  return result.data
}

export async function getVICurve(
  params: ProcessParams,
  voltageRange: [number, number] = [5, 25],
  points: number = 20
): Promise<VICurvePoint[]> {
  const result = await request<{ success: boolean; data: VICurvePoint[] }>('/optimization/predict/vi-curve', {
    method: 'POST',
    body: JSON.stringify({ params, voltageRange, points })
  })
  return result.data
}

export async function optimizeParams(
  baseParams: ProcessParams,
  mode: 'accuracy' | 'mrr' | 'gap',
  targetGap?: number
): Promise<OptimizationResult> {
  const result = await request<{ success: boolean; data: OptimizationResult }>('/optimization/optimize', {
    method: 'POST',
    body: JSON.stringify({ baseParams, mode, targetGap })
  })
  return result.data
}

export async function compareSnapshots(snapshots: SnapshotData[]): Promise<ProfileComparison> {
  const result = await request<{ success: boolean; data: ProfileComparison }>('/optimization/compare', {
    method: 'POST',
    body: JSON.stringify({ snapshots })
  })
  return result.data
}
