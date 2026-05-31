import { useEffect, useRef, useState } from 'react'
import type { SnapshotData } from '../lib/api'

interface ProfileComparisonPanelProps {
  snapshots: SnapshotData[]
  width?: number
  height?: number
}

export function ProfileComparisonPanel({
  snapshots,
  width = 600,
  height = 300
}: ProfileComparisonPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [selectedSnapshots, setSelectedSnapshots] = useState<number[]>([])

  const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

  useEffect(() => {
    if (snapshots.length > 0 && selectedSnapshots.length === 0) {
      setSelectedSnapshots(snapshots.slice(0, Math.min(2, snapshots.length)).map(s => s.id))
    }
  }, [snapshots])

  function toggleSnapshot(id: number) {
    setSelectedSnapshots(prev =>
      prev.includes(id)
        ? prev.filter(sid => sid !== id)
        : [...prev, id]
    )
  }

  useEffect(() => {
    if (!canvasRef.current || selectedSnapshots.length === 0) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`

    const padding = { top: 20, right: 20, bottom: 40, left: 60 }
    const chartWidth = width - padding.left - padding.right
    const chartHeight = height - padding.top - padding.bottom

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(0, 0, width, height)

    const selectedData = snapshots.filter(s => selectedSnapshots.includes(s.id))

    if (selectedData.length === 0) {
      ctx.fillStyle = '#64748b'
      ctx.font = '14px system-ui'
      ctx.textAlign = 'center'
      ctx.fillText('请选择要对比的快照', width / 2, height / 2)
      return
    }

    let allYValues: number[] = []
    selectedData.forEach(s => {
      allYValues = allYValues.concat(s.tool_profile, s.workpiece_profile)
    })

    const minY = Math.min(...allYValues) - 0.2
    const maxY = Math.max(...allYValues) + 0.2
    const resolution = selectedData[0]?.tool_profile.length || 50

    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 1

    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartHeight / 4) * i
      ctx.beginPath()
      ctx.moveTo(padding.left, y)
      ctx.lineTo(width - padding.right, y)
      ctx.stroke()

      const value = maxY - (maxY - minY) * (i / 4)
      ctx.fillStyle = '#94a3b8'
      ctx.textAlign = 'right'
      ctx.fillText(value.toFixed(2) + ' mm', padding.left - 10, y + 4)
    }

    ctx.fillStyle = '#94a3b8'
    ctx.textAlign = 'center'
    ctx.fillText('横向位置 (mm)', width / 2, height - 10)

    ctx.save()
    ctx.translate(15, height / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText('纵向位置 (mm)', 0, 0)
    ctx.restore()

    selectedData.forEach((snapshot, index) => {
      const color = colors[index % colors.length]

      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.setLineDash([])

      ctx.beginPath()
      snapshot.tool_profile.forEach((y, i) => {
        const x = padding.left + (i / (resolution - 1)) * chartWidth
        const yPos = padding.top + ((maxY - y) / (maxY - minY)) * chartHeight
        if (i === 0) ctx.moveTo(x, yPos)
        else ctx.lineTo(x, yPos)
      })
      ctx.stroke()

      ctx.fillStyle = color
      ctx.font = '10px system-ui'
      ctx.textAlign = 'right'
      const lastY = padding.top + ((maxY - snapshot.tool_profile[resolution - 1]) / (maxY - minY)) * chartHeight
      ctx.fillText('阴极', width - padding.right - 5, lastY - 5)

      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.setLineDash([5, 5])

      ctx.beginPath()
      snapshot.workpiece_profile.forEach((y, i) => {
        const x = padding.left + (i / (resolution - 1)) * chartWidth
        const yPos = padding.top + ((maxY - y) / (maxY - minY)) * chartHeight
        if (i === 0) ctx.moveTo(x, yPos)
        else ctx.lineTo(x, yPos)
      })
      ctx.stroke()
      ctx.setLineDash([])

      ctx.fillStyle = color
      ctx.font = '10px system-ui'
      ctx.textAlign = 'right'
      const lastWorkpieceY = padding.top + ((maxY - snapshot.workpiece_profile[resolution - 1]) / (maxY - minY)) * chartHeight
      ctx.fillText('阳极(虚线)', width - padding.right - 5, lastWorkpieceY + 12)
    })

    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 14px system-ui'
    ctx.textAlign = 'left'
    ctx.fillText('轮廓对比', padding.left, 15)

  }, [selectedSnapshots, snapshots, width, height])

  if (snapshots.length === 0) {
    return (
      <div className="bg-slate-800 rounded-lg p-4">
        <div className="text-slate-400 text-center py-8">
          暂无快照数据，请先保存快照
        </div>
      </div>
    )
  }

  return (
    <div className="bg-slate-800 rounded-lg p-4">
      <div className="flex flex-wrap gap-2 mb-4">
        {snapshots.map((snapshot, index) => (
          <button
            key={snapshot.id}
            onClick={() => toggleSnapshot(snapshot.id)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-all ${
              selectedSnapshots.includes(snapshot.id)
                ? 'text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
            style={{
              backgroundColor: selectedSnapshots.includes(snapshot.id)
                ? colors[index % colors.length]
                : undefined
            }}
          >
            {snapshot.name}
          </button>
        ))}
      </div>

      <canvas ref={canvasRef} className="rounded" />

      {selectedSnapshots.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          {snapshots
            .filter(s => selectedSnapshots.includes(s.id))
            .map((snapshot, index) => (
              <div
                key={snapshot.id}
                className="bg-slate-700 rounded p-3"
                style={{ borderLeft: `4px solid ${colors[index % colors.length]}` }}
              >
                <div className="font-medium text-white mb-2">{snapshot.name}</div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-slate-400">精度:</span>
                    <span className="text-white ml-1">{snapshot.forming_accuracy.toFixed(1)}%</span>
                  </div>
                  <div>
                    <span className="text-slate-400">间隙:</span>
                    <span className="text-white ml-1">{snapshot.current_gap.toFixed(3)}mm</span>
                  </div>
                  <div>
                    <span className="text-slate-400">电压:</span>
                    <span className="text-white ml-1">{snapshot.params_snapshot.voltage}V</span>
                  </div>
                  <div>
                    <span className="text-slate-400">流速:</span>
                    <span className="text-white ml-1">{snapshot.params_snapshot.electrolyteFlow}m/s</span>
                  </div>
                  <div>
                    <span className="text-slate-400">最大误差:</span>
                    <span className="text-white ml-1">{(snapshot.maxError || 0).toFixed(4)}mm</span>
                  </div>
                  <div>
                    <span className="text-slate-400">空化因子:</span>
                    <span className="text-white ml-1">{(snapshot.cavitationFactor || 1).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
