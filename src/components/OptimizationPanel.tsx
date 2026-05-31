import { useState } from 'react'
import type { ProcessParams } from '../lib/ecmPhysics'
import { optimizeParams, type OptimizationResult } from '../lib/api'

interface OptimizationPanelProps {
  params: ProcessParams
  onApplyOptimizedParams: (params: ProcessParams) => void
}

export function OptimizationPanel({ params, onApplyOptimizedParams }: OptimizationPanelProps) {
  const [optimizing, setOptimizing] = useState(false)
  const [result, setResult] = useState<OptimizationResult | null>(null)
  const [mode, setMode] = useState<'accuracy' | 'mrr' | 'gap'>('accuracy')
  const [targetGap, setTargetGap] = useState(0.2)

  async function handleOptimize() {
    setOptimizing(true)
    setResult(null)
    try {
      const optimized = await optimizeParams(params, mode, mode === 'gap' ? targetGap : undefined)
      setResult(optimized)
    } catch (error) {
      console.error('Optimization failed:', error)
    } finally {
      setOptimizing(false)
    }
  }

  function handleApply() {
    if (result) {
      onApplyOptimizedParams(result.optimizedParams)
    }
  }

  return (
    <div className="bg-slate-800 rounded-lg p-4">
      <h3 className="text-lg font-semibold text-white mb-4">工艺参数优化</h3>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">
            优化目标
          </label>
          <div className="flex gap-2">
            {[
              { value: 'accuracy', label: '精度优先' },
              { value: 'mrr', label: '效率优先' },
              { value: 'gap', label: '目标间隙' }
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => setMode(opt.value as any)}
                className={`px-4 py-2 rounded text-sm font-medium transition-all ${
                  mode === opt.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {mode === 'gap' && (
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              目标间隙 (mm)
            </label>
            <input
              type="range"
              min="0.05"
              max="0.5"
              step="0.01"
              value={targetGap}
              onChange={e => setTargetGap(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="text-sm text-slate-400 mt-1">{targetGap.toFixed(2)} mm</div>
          </div>
        )}

        <button
          onClick={handleOptimize}
          disabled={optimizing}
          className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded font-medium transition-colors"
        >
          {optimizing ? '优化中...' : '开始优化'}
        </button>

        {result && (
          <div className="mt-4 p-4 bg-slate-700 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium text-white">优化结果</h4>
              <span className={`text-xs px-2 py-1 rounded ${
                result.optimization.converged
                  ? 'bg-green-600 text-white'
                  : 'bg-yellow-600 text-white'
              }`}>
                {result.optimization.converged ? '已收敛' : '未收敛'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-400">
                  {result.predictions.accuracy.toFixed(1)}%
                </div>
                <div className="text-xs text-slate-400">预测精度</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-400">
                  {result.predictions.gap.toFixed(3)}
                </div>
                <div className="text-xs text-slate-400">预测间隙(mm)</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-amber-400">
                  {(result.predictions.mrr * 1000).toFixed(2)}
                </div>
                <div className="text-xs text-slate-400">MRR (mm³/s)</div>
              </div>
            </div>

            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">电压</span>
                <span className="text-white">
                  {params.voltage.toFixed(1)}V → {result.optimizedParams.voltage.toFixed(1)}V
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">电解液流速</span>
                <span className="text-white">
                  {params.electrolyteFlow.toFixed(1)} → {result.optimizedParams.electrolyteFlow.toFixed(1)} m/s
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">进给速率</span>
                <span className="text-white">
                  {(params.toolFeedRate * 1000).toFixed(1)} → {(result.optimizedParams.toolFeedRate * 1000).toFixed(1)} μm/s
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-500 mb-3">
              迭代次数: {result.optimization.iterations} | 评分: {result.optimization.score.toFixed(2)}
            </div>

            <button
              onClick={handleApply}
              className="w-full py-2 bg-green-600 hover:bg-green-700 text-white rounded font-medium transition-colors"
            >
              应用优化参数
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
