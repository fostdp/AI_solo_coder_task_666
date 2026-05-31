import { Play, Pause, RotateCcw, Settings, Camera } from 'lucide-react'
import { useSimulationStore } from '../stores/useSimulationStore'

interface ControlPanelProps {
  onSaveSnapshot: () => void
  onOpenParams: () => void
  onOpenSnapshots: () => void
}

export default function ControlPanel({ onSaveSnapshot, onOpenParams, onOpenSnapshots }: ControlPanelProps) {
  const {
    params,
    isRunning,
    speed,
    setIsRunning,
    setSpeed,
    updateParam,
    reset
  } = useSimulationStore()

  return (
    <div className="bg-slate-800/90 backdrop-blur-sm rounded-xl p-5 shadow-xl border border-slate-700">
      <h2 className="text-xl font-bold text-white mb-5 flex items-center gap-2">
        <Settings className="w-5 h-5 text-blue-400" />
        工艺参数控制
      </h2>

      <div className="space-y-5">
        <div className="flex gap-3 mb-6">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium transition-all ${
              isRunning
                ? 'bg-amber-500 hover:bg-amber-600 text-white'
                : 'bg-green-500 hover:bg-green-600 text-white'
            }`}
          >
            {isRunning ? (
              <><Pause className="w-5 h-5" /> 暂停</>
            ) : (
              <><Play className="w-5 h-5" /> 开始</>
            )}
          </button>
          <button
            onClick={reset}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium bg-slate-600 hover:bg-slate-500 text-white transition-all"
          >
            <RotateCcw className="w-5 h-5" />
            重置
          </button>
        </div>

        <div className="mb-5">
          <label className="block text-sm font-medium text-slate-300 mb-2">
            模拟速度: {speed.toFixed(1)}x
          </label>
          <input
            type="range"
            min="0.1"
            max="10"
            step="0.1"
            value={speed}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider"
          />
          <div className="flex justify-between text-xs text-slate-500 mt-1">
            <span>0.1x</span>
            <span>1x</span>
            <span>5x</span>
            <span>10x</span>
          </div>
        </div>

        <div className="border-t border-slate-700 pt-5">
          <div className="mb-5">
            <label className="block text-sm font-medium text-slate-300 mb-2">
              电压 (V): <span className="text-blue-400 font-bold">{params.voltage.toFixed(1)}</span>
            </label>
            <input
              type="range"
              min="5"
              max="30"
              step="0.5"
              value={params.voltage}
              onChange={(e) => updateParam('voltage', parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider-blue"
            />
            <div className="flex justify-between text-xs text-slate-500 mt-1">
              <span>5V</span>
              <span>15V</span>
              <span>30V</span>
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-sm font-medium text-slate-300 mb-2">
              电解液流速 (m/s): <span className="text-cyan-400 font-bold">{params.electrolyteFlow.toFixed(1)}</span>
            </label>
            <input
              type="range"
              min="0.5"
              max="20"
              step="0.5"
              value={params.electrolyteFlow}
              onChange={(e) => updateParam('electrolyteFlow', parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider-cyan"
            />
            <div className="flex justify-between text-xs text-slate-500 mt-1">
              <span>0.5</span>
              <span>10</span>
              <span>20</span>
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-sm font-medium text-slate-300 mb-2">
              初始间隙 (mm): <span className="text-purple-400 font-bold">{params.initialGap.toFixed(2)}</span>
            </label>
            <input
              type="range"
              min="0.1"
              max="2"
              step="0.05"
              value={params.initialGap}
              onChange={(e) => updateParam('initialGap', parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider-purple"
            />
            <div className="flex justify-between text-xs text-slate-500 mt-1">
              <span>0.1</span>
              <span>1</span>
              <span>2</span>
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-sm font-medium text-slate-300 mb-2">
              工具进给率 (mm/s): <span className="text-amber-400 font-bold">{params.toolFeedRate.toFixed(3)}</span>
            </label>
            <input
              type="range"
              min="0.001"
              max="0.05"
              step="0.001"
              value={params.toolFeedRate}
              onChange={(e) => updateParam('toolFeedRate', parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider-amber"
            />
            <div className="flex justify-between text-xs text-slate-500 mt-1">
              <span>0.001</span>
              <span>0.025</span>
              <span>0.05</span>
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-sm font-medium text-slate-300 mb-2">
              电解液电导率 (S/m): <span className="text-emerald-400 font-bold">{params.electrolyteConductivity.toFixed(0)}</span>
            </label>
            <input
              type="range"
              min="50"
              max="500"
              step="10"
              value={params.electrolyteConductivity}
              onChange={(e) => updateParam('electrolyteConductivity', parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider-emerald"
            />
            <div className="flex justify-between text-xs text-slate-500 mt-1">
              <span>50</span>
              <span>250</span>
              <span>500</span>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-700 pt-5 space-y-3">
          <button
            onClick={onSaveSnapshot}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium bg-indigo-500 hover:bg-indigo-600 text-white transition-all"
          >
            <Camera className="w-5 h-5" />
            保存快照
          </button>
          <button
            onClick={onOpenParams}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-medium bg-slate-700 hover:bg-slate-600 text-slate-200 transition-all"
          >
            <Settings className="w-4 h-4" />
            管理工艺参数
          </button>
          <button
            onClick={onOpenSnapshots}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-medium bg-slate-700 hover:bg-slate-600 text-slate-200 transition-all"
          >
            <Camera className="w-4 h-4" />
            查看快照库
          </button>
        </div>
      </div>
    </div>
  )
}
