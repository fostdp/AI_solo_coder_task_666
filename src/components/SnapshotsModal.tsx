import { useState, useEffect } from 'react'
import { Trash2, Download, Clock, Ruler, Target, AlertTriangle, Waves, Sparkles } from 'lucide-react'
import Modal from './Modal'
import { useSimulationStore } from '../stores/useSimulationStore'
import type { SnapshotData } from '../lib/api'
import { getSnapshots, deleteSnapshot } from '../lib/api'

interface SnapshotsModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function SnapshotsModal({ isOpen, onClose }: SnapshotsModalProps) {
  const { loadSnapshot } = useSimulationStore()
  const [snapshots, setSnapshots] = useState<SnapshotData[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen) {
      loadSnapshots()
    }
  }, [isOpen])

  const loadSnapshots = async () => {
    try {
      const data = await getSnapshots()
      setSnapshots(data)
    } catch (error) {
      console.error('Failed to load snapshots:', error)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个快照吗？')) return

    try {
      await deleteSnapshot(id)
      setSnapshots(snapshots.filter(s => s.id !== id))
    } catch (error) {
      console.error('Failed to delete snapshot:', error)
    }
  }

  const handleLoad = (snapshot: SnapshotData) => {
    loadSnapshot(snapshot)
    onClose()
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getAccuracyColor = (accuracy: number) => {
    if (accuracy >= 90) return 'text-green-400'
    if (accuracy >= 75) return 'text-amber-400'
    return 'text-red-400'
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="成型快照库">
      <div className="space-y-4">
        {snapshots.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <div className="text-5xl mb-4">📷</div>
            <p className="text-lg">暂无保存的快照</p>
            <p className="text-sm mt-2">在模拟过程中点击"保存快照"按钮来记录当前状态</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {snapshots.map((snapshot) => (
              <div
                key={snapshot.id}
                className="bg-slate-900/50 rounded-xl p-5 border border-slate-700 hover:border-slate-600 transition-colors"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h4 className="font-semibold text-white text-lg">{snapshot.name}</h4>
                    <div className="flex items-center gap-2 text-sm text-slate-500 mt-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatDate(snapshot.created_at)}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleLoad(snapshot)}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 rounded-lg transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      加载
                    </button>
                    <button
                      onClick={() => handleDelete(snapshot.id)}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      删除
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div className="bg-slate-800/50 rounded-lg p-2.5">
                    <div className="flex items-center gap-1 text-xs text-slate-400 mb-0.5">
                      <Clock className="w-3 h-3" />
                      模拟时间
                    </div>
                    <div className="text-base font-bold text-white">
                      {snapshot.simulation_time.toFixed(2)} <span className="text-xs text-slate-500">s</span>
                    </div>
                  </div>
                  <div className="bg-slate-800/50 rounded-lg p-2.5">
                    <div className="flex items-center gap-1 text-xs text-slate-400 mb-0.5">
                      <Ruler className="w-3 h-3" />
                      加工间隙
                    </div>
                    <div className="text-base font-bold text-cyan-400">
                      {snapshot.current_gap.toFixed(4)} <span className="text-xs text-slate-500">mm</span>
                    </div>
                  </div>
                  <div className="bg-slate-800/50 rounded-lg p-2.5">
                    <div className="flex items-center gap-1 text-xs text-slate-400 mb-0.5">
                      <Target className="w-3 h-3" />
                      成型精度
                    </div>
                    <div className={`text-base font-bold ${getAccuracyColor(snapshot.forming_accuracy)}`}>
                      {snapshot.forming_accuracy.toFixed(1)} <span className="text-xs text-slate-500">%</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div className="bg-slate-800/50 rounded-lg p-2.5">
                    <div className="flex items-center gap-1 text-xs text-slate-400 mb-0.5">
                      <AlertTriangle className="w-3 h-3" />
                      最大误差
                    </div>
                    <div className="text-base font-bold text-orange-400">
                      {(snapshot.maxError || 0).toFixed(4)} <span className="text-xs text-slate-500">mm</span>
                    </div>
                  </div>
                  <div className="bg-slate-800/50 rounded-lg p-2.5">
                    <div className="flex items-center gap-1 text-xs text-slate-400 mb-0.5">
                      <Waves className="w-3 h-3" />
                      空化系数
                    </div>
                    <div className="text-base font-bold text-teal-400">
                      {((snapshot.cavitationFactor || 1.0) * 100).toFixed(1)} <span className="text-xs text-slate-500">%</span>
                    </div>
                  </div>
                  <div className="bg-slate-800/50 rounded-lg p-2.5">
                    <div className="flex items-center gap-1 text-xs text-slate-400 mb-0.5">
                      <Sparkles className="w-3 h-3" />
                      尖端增强
                    </div>
                    <div className="text-base font-bold text-violet-400">
                      {(snapshot.fieldEnhancement ? Math.max(...snapshot.fieldEnhancement) : 1.0).toFixed(2)} <span className="text-xs text-slate-500">x</span>
                    </div>
                  </div>
                </div>

                {snapshot.params_snapshot && (
                  <div className="border-t border-slate-700 pt-4">
                    <div className="text-xs text-slate-400 mb-2">工艺参数快照</div>
                    <div className="grid grid-cols-4 gap-3 text-xs">
                      <div className="text-slate-400">
                        电压: <span className="text-blue-400">{snapshot.params_snapshot.voltage}V</span>
                      </div>
                      <div className="text-slate-400">
                        流速: <span className="text-cyan-400">{snapshot.params_snapshot.electrolyteFlow}m/s</span>
                      </div>
                      <div className="text-slate-400">
                        初始间隙: <span className="text-purple-400">{snapshot.params_snapshot.initialGap}mm</span>
                      </div>
                      <div className="text-slate-400">
                        进给率: <span className="text-amber-400">{snapshot.params_snapshot.toolFeedRate}mm/s</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
