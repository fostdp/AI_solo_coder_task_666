import { create } from 'zustand'
import {
  type ProcessParams,
  type SimulationState,
  createInitialState,
  simulateStep,
  createDefaultParams
} from '../lib/ecmPhysics'
import type { SnapshotData } from '../lib/api'

interface SimulationStore {
  isRunning: boolean
  speed: number
  domainWidth: number
  resolution: number
  params: ProcessParams
  state: SimulationState
  selectedParamsId: number | null
  showParamsPanel: boolean
  showSnapshotPanel: boolean

  setIsRunning: (isRunning: boolean) => void
  setSpeed: (speed: number) => void
  setParams: (params: ProcessParams) => void
  updateParam: <K extends keyof ProcessParams>(key: K, value: ProcessParams[K]) => void
  step: () => void
  reset: () => void
  loadSnapshot: (snapshot: SnapshotData) => void
  setSelectedParamsId: (id: number | null) => void
  setShowParamsPanel: (show: boolean) => void
  setShowSnapshotPanel: (show: boolean) => void
}

export const useSimulationStore = create<SimulationStore>((set, get) => {
  const defaultParams = createDefaultParams()
  const domainWidth = 10
  const resolution = 200

  return {
    isRunning: false,
    speed: 1,
    domainWidth,
    resolution,
    params: defaultParams,
    state: createInitialState(defaultParams, domainWidth, resolution),
    selectedParamsId: null,
    showParamsPanel: false,
    showSnapshotPanel: false,

    setIsRunning: (isRunning) => set({ isRunning }),

    setSpeed: (speed) => set({ speed }),

    setParams: (params) => {
      set({
        params,
        state: createInitialState(params, get().domainWidth, get().resolution)
      })
    },

    updateParam: (key, value) => {
      set(state => {
        const newParams = { ...state.params, [key]: value }
        return { params: newParams }
      })
    },

    step: () => {
      const { state, speed, domainWidth, resolution, params } = get()
      const dt = 0.016 * speed

      let newState = { ...state, params }

      for (let i = 0; i < Math.ceil(speed); i++) {
        newState = simulateStep(newState, dt / Math.ceil(speed), domainWidth, resolution)
      }

      set({ state: newState })
    },

    reset: () => {
      const { params, domainWidth, resolution } = get()
      set({
        state: createInitialState(params, domainWidth, resolution),
        isRunning: false
      })
    },

    loadSnapshot: (snapshot) => {
      const { resolution } = get()

      set({
        params: snapshot.params_snapshot,
        state: {
          time: snapshot.simulation_time,
          currentGap: snapshot.current_gap,
          currentDensity: new Array(resolution).fill(snapshot.average_current_density),
          averageCurrentDensity: snapshot.average_current_density,
          formingAccuracy: snapshot.forming_accuracy,
          materialRemoved: snapshot.material_removed,
          toolProfile: snapshot.tool_profile,
          workpieceProfile: snapshot.workpiece_profile,
          bubbles: snapshot.bubble_data?.map(b => ({
            ...b,
            vx: 0,
            vy: 0,
            birthTime: 0
          })) ?? [],
          params: snapshot.params_snapshot,
          moduleState: {
            electricField: {
              currentDensity: new Array(resolution).fill(snapshot.average_current_density),
              averageCurrentDensity: snapshot.average_current_density,
              fieldEnhancement: {
                values: snapshot.fieldEnhancement || new Array(resolution).fill(1.0),
                maxEnhancement: snapshot.fieldEnhancementMax || 1.0,
                maxEnhancementPosition: 0,
                averageEnhancement: snapshot.fieldEnhancementAvg || 1.0,
                curvatureDistribution: snapshot.curvatureDistribution || new Array(resolution).fill(0)
              },
              effectiveVoltage: snapshot.effectiveVoltage || 0
            },
            massTransport: {
              removalRates: [],
              averageRemovalRate: 0,
              totalMaterialRemoved: snapshot.material_removed
            },
            cavitation: {
              factors: new Array(resolution).fill(snapshot.cavitationFactor || 1.0),
              averageFactor: snapshot.cavitationFactor || 1.0,
              minFactor: snapshot.cavitationFactor || 1.0,
              cavitationZone: new Array(resolution).fill(false),
              intensity: snapshot.cavitationIntensity || 0
            },
            formingError: {
              distribution: snapshot.errorDistribution || [],
              maxError: snapshot.maxError || 0,
              maxErrorPosition: snapshot.maxErrorPosition || 0,
              meanError: snapshot.formingErrorMean || 0,
              rmse: snapshot.formingErrorRmse || 0,
              stdDev: snapshot.formingErrorStddev || 0
            }
          }
        },
        isRunning: false
      })
    },

    setSelectedParamsId: (id) => set({ selectedParamsId: id }),
    setShowParamsPanel: (show) => set({ showParamsPanel: show }),
    setShowSnapshotPanel: (show) => set({ showSnapshotPanel: show })
  }
})
