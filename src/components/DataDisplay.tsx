import { Activity, Zap, Target, Ruler, Clock, Droplets, TrendingUp, AlertTriangle, Waves, Sparkles } from 'lucide-react'
import { useSimulationStore } from '../stores/useSimulationStore'
import { calculateEquilibriumGap } from '../lib/ecmPhysics'

export default function DataDisplay() {
  const { state, params } = useSimulationStore()

  const equilibriumGap = calculateEquilibriumGap(
    params.voltage,
    params.toolFeedRate,
    params.electrolyteConductivity,
    params.atomicMass,
    params.valence,
    params.faradayConstant,
    params.materialDensity,
    params.electrolyteFlow
  )

  const getAccuracyColor = (accuracy: number) => {
    if (accuracy >= 90) return 'text-green-400'
    if (accuracy >= 75) return 'text-amber-400'
    return 'text-red-400'
  }

  const getGapStatus = () => {
    const diff = Math.abs(state.currentGap - equilibriumGap)
    if (diff < 0.05) return { text: '平衡状态', color: 'text-green-400' }
    if (diff < 0.1) return { text: '趋近平衡', color: 'text-amber-400' }
    return { text: '动态调整', color: 'text-blue-400' }
  }

  const getCavitationStatus = () => {
    const factor = state.moduleState.cavitation?.averageFactor ?? 1.0
    if (factor >= 0.95) return { text: '无空化', color: 'text-green-400' }
    if (factor >= 0.85) return { text: '轻微空化', color: 'text-amber-400' }
    return { text: '显著空化', color: 'text-red-400' }
  }

  const gapStatus = getGapStatus()
  const cavitationStatus = getCavitationStatus()
  const maxEnhancement = state.moduleState.electricField?.fieldEnhancement.maxEnhancement ?? 1.0
  const maxError = state.moduleState.formingError?.maxError ?? 0

  return (
    <div className="bg-slate-800/90 backdrop-blur-sm rounded-xl p-5 shadow-xl border border-slate-700">
      <h2 className="text-xl font-bold text-white mb-5 flex items-center gap-2">
        <Activity className="w-5 h-5 text-emerald-400" />
        实时状态监测
      </h2>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Clock className="w-3 h-3" />
            模拟时间
          </div>
          <div className="text-xl font-bold text-white">
            {state.time.toFixed(2)} <span className="text-xs text-slate-500">s</span>
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Ruler className="w-3 h-3" />
            当前间隙
          </div>
          <div className="text-xl font-bold text-cyan-400">
            {state.currentGap.toFixed(4)} <span className="text-xs text-slate-500">mm</span>
          </div>
          <div className={`text-xs ${gapStatus.color} mt-0.5`}>
            {gapStatus.text}
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Target className="w-3 h-3" />
            平衡间隙
          </div>
          <div className="text-xl font-bold text-purple-400">
            {equilibriumGap.toFixed(4)} <span className="text-xs text-slate-500">mm</span>
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <TrendingUp className="w-3 h-3" />
            成型精度
          </div>
          <div className={`text-xl font-bold ${getAccuracyColor(state.formingAccuracy)}`}>
            {state.formingAccuracy.toFixed(1)} <span className="text-xs text-slate-500">%</span>
          </div>
          <div className="w-full h-1 bg-slate-700 rounded-full mt-1">
            <div
              className={`h-full rounded-full transition-all ${
                state.formingAccuracy >= 90 ? 'bg-green-500' :
                state.formingAccuracy >= 75 ? 'bg-amber-500' : 'bg-red-500'
              }`}
              style={{ width: `${state.formingAccuracy}%` }}
            />
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <AlertTriangle className="w-3 h-3" />
            最大误差
          </div>
          <div className="text-xl font-bold text-orange-400">
            {maxError.toFixed(4)} <span className="text-xs text-slate-500">mm</span>
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Waves className="w-3 h-3" />
            空化系数
          </div>
          <div className={`text-xl font-bold ${cavitationStatus.color}`}>
            {((state.moduleState.cavitation?.averageFactor ?? 1.0) * 100).toFixed(1)} <span className="text-xs text-slate-500">%</span>
          </div>
          <div className={`text-xs mt-0.5 ${cavitationStatus.color}`}>
            {cavitationStatus.text}
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Sparkles className="w-3 h-3" />
            尖端增强
          </div>
          <div className="text-xl font-bold text-violet-400">
            {maxEnhancement.toFixed(2)} <span className="text-xs text-slate-500">x</span>
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Zap className="w-3 h-3" />
            平均电流密度
          </div>
          <div className="text-xl font-bold text-amber-400">
            {state.averageCurrentDensity.toFixed(2)} <span className="text-xs text-slate-500">A/cm²</span>
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700 col-span-2">
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
            <Droplets className="w-3 h-3" />
            材料去除量
          </div>
          <div className="text-xl font-bold text-rose-400">
            {state.materialRemoved.toFixed(6)} <span className="text-xs text-slate-500">mm³</span>
          </div>
        </div>
      </div>

      <div className="mt-5 bg-slate-900/50 rounded-lg p-4 border border-slate-700">
        <div className="text-sm text-slate-400 mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4" />
          电流密度分布 (沿工件宽度)
        </div>
        <div className="flex items-end gap-0.5 h-20">
          {state.currentDensity.filter((_, i) => i % 4 === 0).map((j, i) => {
            const maxJ = Math.max(...state.currentDensity, 1)
            const height = Math.max((j / maxJ) * 100, 5)
            const intensity = j / maxJ
            return (
              <div
                key={i}
                className="flex-1 rounded-t transition-all"
                style={{
                  height: `${height}%`,
                  backgroundColor: `hsl(${210 - intensity * 60}, ${70 + intensity * 20}%, ${50 + intensity * 15}%)`
                }}
                title={`位置 ${i * 2}: ${j.toFixed(2)} A/cm²`}
              />
            )
          })}
        </div>
        <div className="flex justify-between text-xs text-slate-500 mt-2">
          <span>左侧</span>
          <span>中心</span>
          <span>右侧</span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4">
        <div className="bg-blue-500/10 rounded-lg p-3 border border-blue-500/30">
          <div className="text-xs text-blue-400 mb-1">电压</div>
          <div className="text-lg font-bold text-white">{params.voltage.toFixed(1)} V</div>
        </div>
        <div className="bg-cyan-500/10 rounded-lg p-3 border border-cyan-500/30">
          <div className="text-xs text-cyan-400 mb-1">流速</div>
          <div className="text-lg font-bold text-white">{params.electrolyteFlow.toFixed(1)} m/s</div>
        </div>
        <div className="bg-purple-500/10 rounded-lg p-3 border border-purple-500/30">
          <div className="text-xs text-purple-400 mb-1">初始间隙</div>
          <div className="text-lg font-bold text-white">{params.initialGap.toFixed(2)} mm</div>
        </div>
        <div className="bg-amber-500/10 rounded-lg p-3 border border-amber-500/30">
          <div className="text-xs text-amber-400 mb-1">进给率</div>
          <div className="text-lg font-bold text-white">{params.toolFeedRate.toFixed(4)} mm/s</div>
        </div>
      </div>
    </div>
  )
}
