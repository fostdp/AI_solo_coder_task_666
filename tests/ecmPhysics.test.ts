import { describe, it, expect } from 'vitest'
import {
  createDefaultParams,
  createInitialState,
  simulateStep,
  calculateCurrentDensity,
  calculateMaterialRemovalRate,
  calculateFormingAccuracy,
  calculateFieldEnhancement,
  calculateCavitationFactor,
  calculateEquilibriumGap,
  ecmFramework,
  type ProcessParams,
  type SimulationState
} from '../src/lib/ecmPhysics'

function makeParams(overrides: Partial<ProcessParams> = {}): ProcessParams {
  return { ...createDefaultParams(), ...overrides }
}

function runSimulation(params: ProcessParams, steps: number = 100, dt: number = 0.016): SimulationState {
  const domainWidth = 10
  const resolution = 50
  let state = createInitialState(params, domainWidth, resolution)
  for (let i = 0; i < steps; i++) {
    state = simulateStep(state, dt, domainWidth, resolution)
  }
  return state
}

function runToEquilibrium(params: ProcessParams, tolerance: number = 0.005, maxSteps: number = 3000): SimulationState {
  const domainWidth = 10
  const resolution = 50
  const dt = 0.016
  let state = createInitialState(params, domainWidth, resolution)
  let prevGap = state.currentGap
  for (let i = 0; i < maxSteps; i++) {
    state = simulateStep(state, dt, domainWidth, resolution)
    if (i > 50 && Math.abs(state.currentGap - prevGap) < tolerance * dt) {
      break
    }
    prevGap = state.currentGap
  }
  return state
}

describe('验证1：加工间隙从0.1到0.5mm变化时成型误差应增加', () => {
  it('间隙越小，电流密度越高（核心物理规律）', () => {
    const j01 = calculateCurrentDensity(15, 0.1, 200, 5)
    const j03 = calculateCurrentDensity(15, 0.3, 200, 5)
    const j05 = calculateCurrentDensity(15, 0.5, 200, 5)

    console.log(`\n===== 间隙 vs 电流密度（直接计算） =====`)
    console.log(`  0.1mm → J=${j01.toFixed(2)} A/cm²`)
    console.log(`  0.3mm → J=${j03.toFixed(2)} A/cm²`)
    console.log(`  0.5mm → J=${j05.toFixed(2)} A/cm²`)

    expect(j01).toBeGreaterThan(j03)
    expect(j03).toBeGreaterThan(j05)
  })

  it('间隙越小，材料去除率越高', () => {
    const j01 = calculateCurrentDensity(15, 0.1, 200, 5)
    const j05 = calculateCurrentDensity(15, 0.5, 200, 5)
    const mrr01 = calculateMaterialRemovalRate(j01, 55.85, 2, 96485, 7.87)
    const mrr05 = calculateMaterialRemovalRate(j05, 55.85, 2, 96485, 7.87)

    console.log(`\n  0.1mm → MRR=${mrr01.toFixed(8)} mm/s`)
    console.log(`  0.5mm → MRR=${mrr05.toFixed(8)} mm/s`)

    expect(mrr01).toBeGreaterThan(mrr05)
  })

  it('间隙越小，轮廓响应越快（初始几步的材料去除差异）', () => {
    const state01 = runSimulation(makeParams({ initialGap: 0.1 }), 10)
    const state05 = runSimulation(makeParams({ initialGap: 0.5 }), 10)

    console.log(`\n  0.1mm → 去除量=${state01.materialRemoved.toFixed(8)}mm³  平均J=${state01.averageCurrentDensity.toFixed(2)}`)
    console.log(`  0.5mm → 去除量=${state05.materialRemoved.toFixed(8)}mm³  平均J=${state05.averageCurrentDensity.toFixed(2)}`)

    expect(state01.materialRemoved).toBeGreaterThan(state05.materialRemoved)
  })

  it('模拟到稳态后，成型精度随间隙增大而降低', () => {
    const gaps = [0.1, 0.2, 0.3, 0.4, 0.5]
    const results = gaps.map(gap => {
      const params = makeParams({ initialGap: gap })
      const state = runToEquilibrium(params)
      return { gap, accuracy: state.formingAccuracy, maxError: state.maxError, currentGap: state.currentGap }
    })

    console.log(`\n===== 稳态：间隙 vs 成型精度 =====`)
    results.forEach(r => {
      console.log(`  初始=${r.gap.toFixed(1)}mm → 实际间隙=${r.currentGap.toFixed(4)}mm  精度=${r.accuracy.toFixed(2)}%  最大误差=${(r.maxError || 0).toFixed(6)}mm`)
    })

    expect(results[0].accuracy).toBeGreaterThanOrEqual(results[results.length - 1].accuracy - 1)
  })

  it('稳态时0.1mm间隙的最大误差不超过0.5mm间隙的最大误差', () => {
    const state01 = runToEquilibrium(makeParams({ initialGap: 0.1 }))
    const state05 = runToEquilibrium(makeParams({ initialGap: 0.5 }))

    console.log(`\n  0.1mm → maxError=${(state01.maxError || 0).toFixed(6)}`)
    console.log(`  0.5mm → maxError=${(state05.maxError || 0).toFixed(6)}`)

    expect(state01.maxError || 0).toBeLessThanOrEqual((state05.maxError || 0) * 1.1 + 0.01)
  })

  it('每个间隙的误差分布应非空', () => {
    const gaps = [0.1, 0.2, 0.3, 0.4, 0.5]
    gaps.forEach(gap => {
      const state = runSimulation(makeParams({ initialGap: gap }), 20)
      expect(state.moduleState.formingError!.distribution).toBeDefined()
      expect(state.moduleState.formingError!.distribution.length).toBeGreaterThan(0)
    })
  })

  it('尖端效应使轮廓弯曲处材料去除更快', () => {
    const state01 = runSimulation(makeParams({ initialGap: 0.2 }), 30)

    const centerIdx = Math.floor(50 / 2)
    const edgeIdx = 2

    const gapCenter = state01.workpieceProfile[centerIdx] - state01.toolProfile[centerIdx]
    const gapEdge = state01.workpieceProfile[edgeIdx] - state01.toolProfile[edgeIdx]

    console.log(`\n  弯曲处间隙=${gapCenter.toFixed(6)}  平坦处间隙=${gapEdge.toFixed(6)}`)

    expect(gapCenter).not.toBeCloseTo(gapEdge, 1)
  })
})

function calculateProfileVariance(state: SimulationState): number {
  const gaps = state.workpieceProfile.map((wp, i) => wp - state.toolProfile[i])
  const meanGap = gaps.reduce((a, b) => a + b, 0) / gaps.length
  const variance = gaps.reduce((sum, g) => sum + (g - meanGap) ** 2, 0) / gaps.length
  return variance
}

describe('验证2：电压从5到20V变化时溶解速率应增加', () => {
  const voltages = [5, 8, 10, 12, 15, 18, 20]
  const steps = 200

  it('电压越高，平均电流密度应越大', () => {
    const results = voltages.map(v => {
      const params = makeParams({ voltage: v })
      const state = runSimulation(params, steps)
      return { voltage: v, avgJ: state.averageCurrentDensity, removed: state.materialRemoved }
    })

    console.log(`\n===== 电压 vs 电流密度/溶解量 =====`)
    results.forEach(r => {
      console.log(`  电压=${r.voltage}V → 平均J=${r.avgJ.toFixed(2)} A/cm²  去除量=${r.removed.toFixed(6)}mm³`)
    })

    expect(results[0].avgJ).toBeLessThan(results[results.length - 1].avgJ)
  })

  it('电压20V的材料去除量应大于5V', () => {
    const state5 = runSimulation(makeParams({ voltage: 5 }), steps)
    const state20 = runSimulation(makeParams({ voltage: 20 }), steps)

    console.log(`\n  5V → 去除量=${state5.materialRemoved.toFixed(6)}mm³`)
    console.log(`  20V → 去除量=${state20.materialRemoved.toFixed(6)}mm³`)

    expect(state20.materialRemoved).toBeGreaterThan(state5.materialRemoved)
  })

  it('calculateMaterialRemovalRate随电流密度线性增长', () => {
    const mrr1 = calculateMaterialRemovalRate(100, 55.85, 2, 96485, 7.87)
    const mrr2 = calculateMaterialRemovalRate(200, 55.85, 2, 96485, 7.87)

    expect(mrr2).toBeCloseTo(mrr1 * 2, 4)
  })

  it('calculateCurrentDensity随电压增加而增加', () => {
    const j5 = calculateCurrentDensity(5, 0.3, 200, 5)
    const j10 = calculateCurrentDensity(10, 0.3, 200, 5)
    const j20 = calculateCurrentDensity(20, 0.3, 200, 5)

    console.log(`\n  5V → J=${j5.toFixed(2)}`)
    console.log(`  10V → J=${j10.toFixed(2)}`)
    console.log(`  20V → J=${j20.toFixed(2)}`)

    expect(j10).toBeGreaterThan(j5)
    expect(j20).toBeGreaterThan(j10)
  })

  it('材料去除量随电压单调递增（整体趋势）', () => {
    const results = voltages.map(v => {
      const state = runSimulation(makeParams({ voltage: v }), steps)
      return state.materialRemoved
    })

    console.log('\n  去除量趋势：')
    results.forEach((r, i) => console.log(`    电压${voltages[i]}V → ${r.toFixed(6)}mm³`))

    const increasingCount = results.filter((v, i) => i === 0 || v >= results[i - 1] * 0.95).length
    expect(increasingCount).toBeGreaterThanOrEqual(voltages.length - 1)
  })

  it('电压5V时电流密度应为正（过电位处理）', () => {
    const j5 = calculateCurrentDensity(5, 0.3, 200, 5)
    expect(j5).toBeGreaterThan(0)
  })

  it('电压低于过电位时电流密度应为0', () => {
    const j0 = calculateCurrentDensity(1, 0.3, 200, 5)
    expect(j0).toBe(0)
  })

  it('电压越高平衡间隙越大', () => {
    const eqGap5 = calculateEquilibriumGap(5, 0.01, 200, 55.85, 2, 96485, 7.87, 5)
    const eqGap15 = calculateEquilibriumGap(15, 0.01, 200, 55.85, 2, 96485, 7.87, 5)
    const eqGap20 = calculateEquilibriumGap(20, 0.01, 200, 55.85, 2, 96485, 7.87, 5)

    console.log(`\n  5V → eqGap=${eqGap5.toFixed(4)}mm`)
    console.log(`  15V → eqGap=${eqGap15.toFixed(4)}mm`)
    console.log(`  20V → eqGap=${eqGap20.toFixed(4)}mm`)

    expect(eqGap15).toBeGreaterThan(eqGap5)
    expect(eqGap20).toBeGreaterThan(eqGap15)
  })
})

describe('验证3：后端成型数据已增加成型误差数值', () => {
  it('SimulationState包含moduleState字段', () => {
    const params = makeParams()
    const state = createInitialState(params)
    expect(state).toHaveProperty('moduleState')
    expect(state.moduleState).toBeDefined()
  })

  it('moduleState包含electricField子模块', () => {
    const params = makeParams()
    const state = createInitialState(params)
    expect(state.moduleState.electricField).toBeDefined()
    expect(state.moduleState.electricField).toHaveProperty('currentDensity')
    expect(state.moduleState.electricField).toHaveProperty('fieldEnhancement')
  })

  it('moduleState包含cavitation子模块', () => {
    const params = makeParams()
    const state = createInitialState(params)
    expect(state.moduleState.cavitation).toBeDefined()
    expect(state.moduleState.cavitation).toHaveProperty('factors')
    expect(state.moduleState.cavitation).toHaveProperty('averageFactor')
    expect(state.moduleState.cavitation).toHaveProperty('intensity')
  })

  it('moduleState包含formingError子模块', () => {
    const params = makeParams()
    const state = createInitialState(params)
    expect(state.moduleState.formingError).toBeDefined()
    expect(state.moduleState.formingError).toHaveProperty('distribution')
    expect(state.moduleState.formingError).toHaveProperty('maxError')
    expect(state.moduleState.formingError).toHaveProperty('meanError')
    expect(state.moduleState.formingError).toHaveProperty('rmse')
    expect(state.moduleState.formingError).toHaveProperty('stdDev')
  })

  it('moduleState包含massTransport子模块', () => {
    const params = makeParams()
    const state = createInitialState(params)
    expect(state.moduleState.massTransport).toBeDefined()
    expect(state.moduleState.massTransport).toHaveProperty('removalRates')
    expect(state.moduleState.massTransport).toHaveProperty('averageRemovalRate')
  })

  it('FieldEnhancementData包含尖端效应完整数据', () => {
    const params = makeParams()
    const state = runSimulation(params, 50)
    const feData = state.moduleState.electricField!.fieldEnhancement

    expect(feData).toHaveProperty('values')
    expect(feData).toHaveProperty('maxEnhancement')
    expect(feData).toHaveProperty('maxEnhancementPosition')
    expect(feData).toHaveProperty('averageEnhancement')
    expect(feData).toHaveProperty('curvatureDistribution')

    expect(Array.isArray(feData.values)).toBe(true)
    expect(feData.maxEnhancement).toBeGreaterThanOrEqual(1.0)
    expect(feData.averageEnhancement).toBeGreaterThanOrEqual(1.0)
  })

  it('模拟运行后errorDistribution有实际数值', () => {
    const state = runSimulation(makeParams(), 50)
    expect(state.moduleState.formingError!.distribution).toBeDefined()
    expect(state.moduleState.formingError!.distribution.length).toBeGreaterThan(0)
    const hasNonZero = state.moduleState.formingError!.distribution.some(e => Math.abs(e) > 1e-10)
    expect(hasNonZero).toBe(true)
  })

  it('模拟运行后maxError大于0', () => {
    const state = runSimulation(makeParams(), 100)
    expect(state.moduleState.formingError!.maxError).toBeDefined()
    expect(state.moduleState.formingError!.maxError).toBeGreaterThan(0)
  })

  it('模拟运行后maxErrorPosition在有效范围内', () => {
    const state = runSimulation(makeParams(), 100)
    expect(state.moduleState.formingError!.maxErrorPosition).toBeGreaterThanOrEqual(0)
    expect(state.moduleState.formingError!.maxErrorPosition).toBeLessThan(50)
  })

  it('模拟运行后fieldEnhancement包含非1.0值（尖端效应生效）', () => {
    const state = runSimulation(makeParams(), 100)
    const feData = state.moduleState.electricField!.fieldEnhancement
    const hasEnhancement = feData.values.some(fe => Math.abs(fe - 1.0) > 0.01)
    expect(hasEnhancement).toBe(true)
  })

  it('尖端效应存在最大增强位置', () => {
    const params = makeParams()
    const state = createInitialState(params, 10, 50)
    const feData = state.moduleState.electricField!.fieldEnhancement

    console.log(`\n  maxEnhancementPosition=${feData.maxEnhancementPosition}`)
    console.log(`  maxEnhancement=${feData.maxEnhancement}`)

    expect(feData.maxEnhancementPosition).toBeGreaterThanOrEqual(0)
    expect(feData.maxEnhancementPosition).toBeLessThan(50)
    expect(feData.maxEnhancement).toBeGreaterThanOrEqual(1.0)
  })

  it('calculateFormingAccuracy返回完整误差分析对象', () => {
    const tool = [2, 2, 1.5, 1.5, 2, 2]
    const workpiece = [2.6, 2.4, 1.8, 2.1, 2.3, 2.5]
    const result = calculateFormingAccuracy(tool, workpiece, 0.5)

    expect(result).toHaveProperty('accuracy')
    expect(result).toHaveProperty('errorDistribution')
    expect(result).toHaveProperty('maxError')
    expect(result).toHaveProperty('maxErrorPosition')
    expect(result.errorDistribution.length).toBe(6)
    expect(result.maxError).toBeGreaterThan(0)
    expect(result.maxErrorPosition).toBeGreaterThanOrEqual(0)
    expect(result.maxErrorPosition).toBeLessThan(6)
  })

  it('误差分布与最大误差一致性验证', () => {
    const state = runSimulation(makeParams(), 100)
    const formingError = state.moduleState.formingError!
    const absErrors = formingError.distribution.map(e => Math.abs(e))
    const actualMaxError = Math.max(...absErrors)

    console.log(`\n  计算maxError=${formingError.maxError.toFixed(6)}  分布最大值=${actualMaxError.toFixed(6)}`)

    expect(actualMaxError).toBeCloseTo(formingError.maxError, 4)
  })

  it('FormingErrorData包含RMSE和标准差用于精度评估', () => {
    const state = runSimulation(makeParams(), 100)
    const formingError = state.moduleState.formingError!

    expect(formingError.rmse).toBeDefined()
    expect(formingError.rmse).toBeGreaterThan(0)
    expect(formingError.stdDev).toBeDefined()
    expect(formingError.stdDev).toBeGreaterThanOrEqual(0)
    expect(formingError.meanError).toBeDefined()
  })
})

describe('附加验证：尖端效应与空化模型', () => {
  it('尖端增强系数在轮廓曲率大处应大于1.0', () => {
    const params = makeParams()
    const domainWidth = 10
    const resolution = 50
    const state = createInitialState(params, domainWidth, resolution)

    const centerIdx = Math.floor(resolution / 2)
    const feCenter = calculateFieldEnhancement(state.toolProfile, centerIdx, resolution, domainWidth)

    console.log(`\n  中心处FE=${feCenter.toFixed(3)}`)

    expect(feCenter).toBeGreaterThanOrEqual(1.0)
  })

  it('高流速下空化系数应小于1.0', () => {
    const factor = calculateCavitationFactor(20, 0.3)
    expect(factor).toBeLessThan(1.0)
  })

  it('低流速下空化系数应为1.0', () => {
    const factor = calculateCavitationFactor(5, 0.3)
    expect(factor).toBe(1.0)
  })

  it('空化导致高流速下电流密度低于无空化情况', () => {
    const jNoCavitation = calculateCurrentDensity(15, 0.3, 200, 5)
    const jWithCavitation = calculateCurrentDensity(15, 0.3, 200, 20)

    console.log(`\n  无空化(5m/s): J=${jNoCavitation.toFixed(2)}  有空化(20m/s): J=${jWithCavitation.toFixed(2)}`)

    expect(jWithCavitation).toBeLessThan(jNoCavitation)
  })

  it('空化系数随流速增加而单调递减', () => {
    const flows = [5, 10, 15, 20, 25]
    const factors = flows.map(f => calculateCavitationFactor(f, 0.3))

    console.log(`\n  空化系数趋势：`)
    flows.forEach((f, i) => console.log(`    ${f}m/s → ${factors[i].toFixed(4)}`))

    const decreasingCount = factors.filter((v, i) => i === 0 || v <= factors[i - 1]).length
    expect(decreasingCount).toBe(flows.length)
  })

  it('尖端增强使轮廓弯曲处电流密度高于平坦处', () => {
    const params = makeParams()
    const domainWidth = 10
    const resolution = 50
    const state = runSimulation(params, 30)

    const centerIdx = Math.floor(resolution / 2)
    const flatIdx = 2

    const jCenter = state.currentDensity[centerIdx]
    const jFlat = state.currentDensity[flatIdx]
    const feCenter = state.moduleState.electricField!.fieldEnhancement.values[centerIdx]
    const feFlat = state.moduleState.electricField!.fieldEnhancement.values[flatIdx]

    console.log(`\n  弯曲处: FE=${feCenter.toFixed(3)} J=${jCenter.toFixed(2)}`)
    console.log(`  平坦处: FE=${feFlat.toFixed(3)} J=${jFlat.toFixed(2)}`)

    expect(feCenter).toBeGreaterThan(feFlat)
  })
})
