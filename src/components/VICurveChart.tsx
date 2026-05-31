import { useEffect, useRef, useState } from 'react'
import type { ProcessParams } from '../lib/ecmPhysics'
import { getVICurve, type VICurvePoint } from '../lib/api'

interface VICurveChartProps {
  params: ProcessParams
  width?: number
  height?: number
}

export function VICurveChart({ params, width = 400, height = 250 }: VICurveChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [curveData, setCurveData] = useState<VICurvePoint[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadCurveData()
  }, [params.voltage, params.electrolyteFlow, params.electrolyteConductivity])

  async function loadCurveData() {
    setLoading(true)
    try {
      const data = await getVICurve(params)
      setCurveData(data)
    } catch (error) {
      console.error('Failed to load VI curve:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!canvasRef.current || curveData.length === 0) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`

    const padding = { top: 30, right: 40, bottom: 40, left: 60 }
    const chartWidth = width - padding.left - padding.right
    const chartHeight = height - padding.top - padding.bottom

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(0, 0, width, height)

    ctx.fillStyle = '#ffffff'
    ctx.font = '12px system-ui'
    ctx.textAlign = 'center'
    ctx.fillText('电压 (V)', width / 2, height - 10)

    ctx.save()
    ctx.translate(15, height / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText('电流密度 (A/mm²)', 0, 0)
    ctx.restore()

    const maxCurrent = Math.max(...curveData.map(d => d.currentDensity)) * 1.2
    const minVoltage = Math.min(...curveData.map(d => d.voltage))
    const maxVoltage = Math.max(...curveData.map(d => d.voltage))

    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 1

    for (let i = 0; i <= 5; i++) {
      const y = padding.top + (chartHeight / 5) * i
      ctx.beginPath()
      ctx.moveTo(padding.left, y)
      ctx.lineTo(width - padding.right, y)
      ctx.stroke()

      const value = maxCurrent * (1 - i / 5)
      ctx.fillStyle = '#94a3b8'
      ctx.textAlign = 'right'
      ctx.fillText(value.toFixed(2), padding.left - 10, y + 4)
    }

    for (let i = 0; i <= 5; i++) {
      const x = padding.left + (chartWidth / 5) * i
      ctx.beginPath()
      ctx.moveTo(x, padding.top)
      ctx.lineTo(x, height - padding.bottom)
      ctx.stroke()

      const value = minVoltage + (maxVoltage - minVoltage) * (i / 5)
      ctx.fillStyle = '#94a3b8'
      ctx.textAlign = 'center'
      ctx.fillText(value.toFixed(0), x, height - padding.bottom + 20)
    }

    const gradient = ctx.createLinearGradient(0, padding.top, 0, height - padding.bottom)
    gradient.addColorStop(0, '#3b82f6')
    gradient.addColorStop(1, '#60a5fa')

    ctx.strokeStyle = gradient
    ctx.lineWidth = 3
    ctx.beginPath()

    curveData.forEach((point, i) => {
      const x = padding.left + ((point.voltage - minVoltage) / (maxVoltage - minVoltage)) * chartWidth
      const y = padding.top + (1 - point.currentDensity / maxCurrent) * chartHeight

      if (i === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    })
    ctx.stroke()

    const currentX = padding.left + ((params.voltage - minVoltage) / (maxVoltage - minVoltage)) * chartWidth
    const currentPoint = curveData.find(d => Math.abs(d.voltage - params.voltage) < 0.5)
    if (currentPoint) {
      const currentY = padding.top + (1 - currentPoint.currentDensity / maxCurrent) * chartHeight

      ctx.beginPath()
      ctx.arc(currentX, currentY, 6, 0, Math.PI * 2)
      ctx.fillStyle = '#f59e0b'
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.fillStyle = '#fbbf24'
      ctx.beginPath()
      ctx.arc(currentX, currentY, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 10px system-ui'
      ctx.textAlign = 'left'
      ctx.fillText(`当前: ${params.voltage}V`, currentX + 15, currentY - 5)
      ctx.fillText(`${currentPoint.currentDensity.toFixed(3)} A/mm²`, currentX + 15, currentY + 8)
    }

    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 14px system-ui'
    ctx.textAlign = 'left'
    ctx.fillText('电压-电流特性曲线', padding.left, 18)
  }, [curveData, params.voltage, width, height])

  return (
    <div className="bg-slate-800 rounded-lg p-4">
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-slate-400">加载中...</div>
        </div>
      ) : (
        <canvas ref={canvasRef} className="rounded" />
      )}
    </div>
  )
}
