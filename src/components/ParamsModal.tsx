import { useState, useEffect } from 'react'
import { Save, Trash2, Download, Plus, Edit3 } from 'lucide-react'
import Modal from './Modal'
import { useSimulationStore } from '../stores/useSimulationStore'
import type { ProcessParams } from '../lib/ecmPhysics'
import {
  getProcessParams,
  createProcessParams,
  updateProcessParams,
  deleteProcessParams
} from '../lib/api'

interface ParamsModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function ParamsModal({ isOpen, onClose }: ParamsModalProps) {
  const { params, setParams, setSelectedParamsId } = useSimulationStore()
  const [savedParams, setSavedParams] = useState<ProcessParams[]>([])
  const [editMode, setEditMode] = useState<'new' | 'edit' | null>(null)
  const [editData, setEditData] = useState<ProcessParams>({
    name: '',
    voltage: 15,
    electrolyteFlow: 5,
    initialGap: 0.5,
    toolFeedRate: 0.01,
    electrolyteConductivity: 200,
    faradayConstant: 96485,
    atomicMass: 55.85,
    valence: 2,
    materialDensity: 7.87
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen) {
      loadParams()
    }
  }, [isOpen])

  const loadParams = async () => {
    try {
      const data = await getProcessParams()
      setSavedParams(data)
    } catch (error) {
      console.error('Failed to load process parameters:', error)
    }
  }

  const handleSave = async () => {
    if (!editData.name.trim()) {
      alert('请输入参数名称')
      return
    }

    setLoading(true)
    try {
      if (editMode === 'new') {
        const newParams = await createProcessParams(editData)
        setSavedParams([newParams, ...savedParams])
      } else if (editMode === 'edit' && editData.id) {
        const updated = await updateProcessParams(editData)
        setSavedParams(savedParams.map(p => p.id === updated.id ? updated : p))
      }
      setEditMode(null)
    } catch (error) {
      console.error('Failed to save parameters:', error)
    }
    setLoading(false)
  }

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这套工艺参数吗？')) return

    try {
      await deleteProcessParams(id)
      setSavedParams(savedParams.filter(p => p.id !== id))
    } catch (error) {
      console.error('Failed to delete parameters:', error)
    }
  }

  const handleLoad = (p: ProcessParams) => {
    setParams(p)
    setSelectedParamsId(p.id ?? null)
    onClose()
  }

  const startNew = () => {
    setEditData({
      ...params,
      name: '',
      id: undefined
    })
    setEditMode('new')
  }

  const startEdit = (p: ProcessParams) => {
    setEditData({ ...p })
    setEditMode('edit')
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="工艺参数管理">
      <div className="space-y-4">
        <div className="flex gap-2">
          <button
            onClick={startNew}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            保存当前参数为新方案
          </button>
        </div>

        {editMode && (
          <div className="bg-slate-900/50 rounded-xl p-5 border border-slate-700">
            <h4 className="font-semibold text-white mb-4 flex items-center gap-2">
              <Edit3 className="w-4 h-4" />
              {editMode === 'new' ? '新建工艺参数' : '编辑工艺参数'}
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-sm text-slate-400 mb-1">参数名称</label>
                <input
                  type="text"
                  value={editData.name}
                  onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  placeholder="输入参数方案名称"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">电压 (V)</label>
                <input
                  type="number"
                  value={editData.voltage}
                  onChange={(e) => setEditData({ ...editData, voltage: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  step="0.5"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">电解液流速 (m/s)</label>
                <input
                  type="number"
                  value={editData.electrolyteFlow}
                  onChange={(e) => setEditData({ ...editData, electrolyteFlow: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  step="0.5"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">初始间隙 (mm)</label>
                <input
                  type="number"
                  value={editData.initialGap}
                  onChange={(e) => setEditData({ ...editData, initialGap: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  step="0.05"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">工具进给率 (mm/s)</label>
                <input
                  type="number"
                  value={editData.toolFeedRate}
                  onChange={(e) => setEditData({ ...editData, toolFeedRate: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  step="0.001"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">电导率 (S/m)</label>
                <input
                  type="number"
                  value={editData.electrolyteConductivity}
                  onChange={(e) => setEditData({ ...editData, electrolyteConductivity: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  step="10"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">法拉第常数</label>
                <input
                  type="number"
                  value={editData.faradayConstant}
                  onChange={(e) => setEditData({ ...editData, faradayConstant: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">原子质量 (g/mol)</label>
                <input
                  type="number"
                  value={editData.atomicMass}
                  onChange={(e) => setEditData({ ...editData, atomicMass: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  step="0.01"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">化合价</label>
                <input
                  type="number"
                  value={editData.valence}
                  onChange={(e) => setEditData({ ...editData, valence: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  step="1"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">材料密度 (g/cm³)</label>
                <input
                  type="number"
                  value={editData.materialDensity}
                  onChange={(e) => setEditData({ ...editData, materialDensity: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                  step="0.01"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={handleSave}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white rounded-lg transition-colors"
              >
                <Save className="w-4 h-4" />
                {loading ? '保存中...' : '保存'}
              </button>
              <button
                onClick={() => setEditMode(null)}
                className="px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <h4 className="font-semibold text-slate-300">已保存的参数方案</h4>
          {savedParams.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              暂无保存的工艺参数方案
            </div>
          ) : (
            savedParams.map((p) => (
              <div
                key={p.id}
                className="bg-slate-900/50 rounded-lg p-4 border border-slate-700 hover:border-slate-600 transition-colors"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-white">{p.name}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleLoad(p)}
                      className="flex items-center gap-1 px-3 py-1 text-sm bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 rounded transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      加载
                    </button>
                    <button
                      onClick={() => startEdit(p)}
                      className="flex items-center gap-1 px-3 py-1 text-sm bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 rounded transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      编辑
                    </button>
                    <button
                      onClick={() => handleDelete(p.id!)}
                      className="flex items-center gap-1 px-3 py-1 text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      删除
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-3 text-xs text-slate-400">
                  <div>电压: <span className="text-blue-400">{p.voltage}V</span></div>
                  <div>流速: <span className="text-cyan-400">{p.electrolyteFlow}m/s</span></div>
                  <div>间隙: <span className="text-purple-400">{p.initialGap}mm</span></div>
                  <div>进给率: <span className="text-amber-400">{p.toolFeedRate}mm/s</span></div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  )
}
