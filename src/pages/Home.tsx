import { useState } from 'react'
import { Beaker, Info, BarChart2, GitCompare, Settings } from 'lucide-react'
import ECMCanvas from '../components/ECMCanvas'
import ControlPanel from '../components/ControlPanel'
import DataDisplay from '../components/DataDisplay'
import ParamsModal from '../components/ParamsModal'
import SnapshotsModal from '../components/SnapshotsModal'
import { VICurveChart } from '../components/VICurveChart'
import { ProfileComparisonPanel } from '../components/ProfileComparisonPanel'
import { OptimizationPanel } from '../components/OptimizationPanel'
import { useSimulationStore } from '../stores/useSimulationStore'
import { createSnapshot, getSnapshots, type SnapshotData } from '../lib/api'

export default function Home() {
  const { state, params, selectedParamsId, showParamsPanel, showSnapshotPanel, setShowParamsPanel, setShowSnapshotPanel, setParams } = useSimulationStore()
  const [saveStatus, setSaveStatus] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'simulation' | 'analysis' | 'optimization'>('simulation')
  const [snapshots, setSnapshots] = useState<SnapshotData[]>([])
  const [snapshotsLoaded, setSnapshotsLoaded] = useState(false)

  const handleSaveSnapshot = async () => {
    const name = prompt('请输入快照名称:', `快照 ${new Date().toLocaleString('zh-CN')}`)
    if (!name) return

    try {
      setSaveStatus('保存中...')
      await createSnapshot(name, state, selectedParamsId ?? undefined)
      setSaveStatus('保存成功!')
      loadSnapshots()
      setTimeout(() => setSaveStatus(null), 2000)
    } catch (error) {
      console.error('Failed to save snapshot:', error)
      setSaveStatus('保存失败')
      setTimeout(() => setSaveStatus(null), 2000)
    }
  }

  async function loadSnapshots() {
    try {
      const data = await getSnapshots()
      setSnapshots(data)
      setSnapshotsLoaded(true)
    } catch (error) {
      console.error('Failed to load snapshots:', error)
    }
  }

  function handleApplyOptimizedParams(optimizedParams: any) {
    setParams({
      ...optimizedParams,
      id: params.id,
      name: params.name
    })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <header className="bg-slate-800/50 backdrop-blur-sm border-b border-slate-700 sticky top-0 z-40">
        <div className="max-w-[1800px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center">
                <Beaker className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">电解加工成型模拟系统</h1>
                <p className="text-xs text-slate-400">Electrochemical Machining Simulation</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {saveStatus && (
                <span className={`text-sm px-3 py-1.5 rounded-lg ${
                  saveStatus.includes('成功') ? 'bg-green-500/20 text-green-400' :
                  saveStatus.includes('失败') ? 'bg-red-500/20 text-red-400' :
                  'bg-blue-500/20 text-blue-400'
                }`}>
                  {saveStatus}
                </span>
              )}
              <div className="flex items-center gap-2 text-sm text-slate-400 bg-slate-700/50 px-3 py-1.5 rounded-lg">
                <Info className="w-4 h-4" />
                <span>调整参数后点击开始运行模拟</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1800px] mx-auto p-6">
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('simulation')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'simulation'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Beaker className="w-4 h-4" />
            模拟实验
          </button>
          <button
            onClick={() => {
              setActiveTab('analysis')
              if (!snapshotsLoaded) loadSnapshots()
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'analysis'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            数据分析
          </button>
          <button
            onClick={() => setActiveTab('optimization')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'optimization'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
            参数优化
          </button>
        </div>

        {activeTab === 'simulation' && (
          <>
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-12 lg:col-span-3">
                <ControlPanel
                  onSaveSnapshot={handleSaveSnapshot}
                  onOpenParams={() => setShowParamsPanel(true)}
                  onOpenSnapshots={() => setShowSnapshotPanel(true)}
                />
              </div>

              <div className="col-span-12 lg:col-span-6">
                <div className="bg-slate-800/90 backdrop-blur-sm rounded-xl p-4 shadow-xl border border-slate-700 h-[600px]">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-lg font-bold text-white">加工过程可视化</h2>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${
                        useSimulationStore.getState().isRunning ? 'bg-green-500 animate-pulse' : 'bg-slate-500'
                      }`} />
                      <span className="text-sm text-slate-400">
                        {useSimulationStore.getState().isRunning ? '运行中' : '已暂停'}
                      </span>
                    </div>
                  </div>
                  <div className="h-[calc(100%-44px)]">
                    <ECMCanvas />
                  </div>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-3">
                <DataDisplay />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-4 border border-slate-700">
                <h3 className="text-sm font-semibold text-blue-400 mb-2">⚡ 电场模型</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  基于欧姆定律和拉普拉斯方程简化计算，考虑电解液电导率、过电位和加工间隙对电流密度分布的影响。
                </p>
              </div>
              <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-4 border border-slate-700">
                <h3 className="text-sm font-semibold text-cyan-400 mb-2">💧 物质传输</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  模拟电解产物（金属离子、氢气气泡）在电解液中的传输过程，考虑电解液流速对传质效率的影响。
                </p>
              </div>
              <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-4 border border-slate-700">
                <h3 className="text-sm font-semibold text-amber-400 mb-2">🔬 材料溶解</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  基于法拉第电解定律计算阳极材料去除率，考虑原子质量、化合价和材料密度等物理参数。
                </p>
              </div>
            </div>
          </>
        )}

        {activeTab === 'analysis' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <VICurveChart params={params} width={500} height={300} />
              <div className="bg-slate-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-4">仿真参数说明</h3>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">当前电压</span>
                    <span className="text-white font-medium">{params.voltage} V</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">电解液流速</span>
                    <span className="text-white font-medium">{params.electrolyteFlow} m/s</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">电导率</span>
                    <span className="text-white font-medium">{params.electrolyteConductivity} S/mm</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">初始间隙</span>
                    <span className="text-white font-medium">{params.initialGap} mm</span>
                  </div>
                </div>
                <div className="mt-4 p-3 bg-blue-900/30 rounded-lg">
                  <p className="text-xs text-blue-300">
                    💡 电压-电流特性曲线展示了不同电压下的电流密度变化。曲线斜率反映了加工系统的阻抗特性。
                  </p>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-4">
                <GitCompare className="w-5 h-5 text-cyan-400" />
                <h3 className="text-lg font-semibold text-white">轮廓对比分析</h3>
              </div>
              <ProfileComparisonPanel snapshots={snapshots} width={800} height={350} />
            </div>
          </div>
        )}

        {activeTab === 'optimization' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <OptimizationPanel
              params={params}
              onApplyOptimizedParams={handleApplyOptimizedParams}
            />
            <div className="space-y-6">
              <div className="bg-slate-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-4">优化模式说明</h3>
                <div className="space-y-4">
                  <div className="p-3 bg-green-900/30 rounded-lg">
                    <h4 className="text-sm font-medium text-green-400 mb-1">精度优先模式</h4>
                    <p className="text-xs text-slate-400">
                      追求最高成型精度，适用于精密零件加工。会降低进给速率以保证间隙稳定性。
                    </p>
                  </div>
                  <div className="p-3 bg-amber-900/30 rounded-lg">
                    <h4 className="text-sm font-medium text-amber-400 mb-1">效率优先模式</h4>
                    <p className="text-xs text-slate-400">
                      追求最大材料去除率，适用于粗加工。在保证基本精度的前提下提高加工速度。
                    </p>
                  </div>
                  <div className="p-3 bg-blue-900/30 rounded-lg">
                    <h4 className="text-sm font-medium text-blue-400 mb-1">目标间隙模式</h4>
                    <p className="text-xs text-slate-400">
                      根据指定的目标间隙自动匹配电压、流速和进给速率参数组合。
                    </p>
                  </div>
                </div>
              </div>
              <div className="bg-slate-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-4">优化算法</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  采用基于梯度的局部搜索算法，结合电化学加工理论模型进行参数优化。
                  优化目标函数综合考虑成型精度、加工间隙稳定性和材料去除率。
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      <ParamsModal
        isOpen={showParamsPanel}
        onClose={() => setShowParamsPanel(false)}
      />

      <SnapshotsModal
        isOpen={showSnapshotPanel}
        onClose={() => setShowSnapshotPanel(false)}
      />
    </div>
  )
}
