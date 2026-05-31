import { useEffect, useRef, useState } from 'react'
import { useSimulationStore } from '../stores/useSimulationStore'

interface Point {
  x: number
  y: number
}

export default function ECMCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { state, domainWidth, isRunning, step, resolution } = useSimulationStore()
  const animationRef = useRef<number>()
  const [hoverPosition, setHoverPosition] = useState<number | null>(null)

  useEffect(() => {
    if (isRunning) {
      const animate = () => {
        step()
        animationRef.current = requestAnimationFrame(animate)
      }
      animationRef.current = requestAnimationFrame(animate)
    } else {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [isRunning, step])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const width = rect.width
    const height = rect.height
    const margin = { left: 70, right: 30, top: 50, bottom: 70 }
    const plotWidth = width - margin.left - margin.right
    const plotHeight = height - margin.top - margin.bottom

    const domainHeight = 6
    const scaleX = plotWidth / domainWidth
    const scaleY = plotHeight / domainHeight

    const toCanvasX = (x: number) => margin.left + x * scaleX
    const toCanvasY = (y: number) => height - margin.bottom - y * scaleY

    ctx.clearRect(0, 0, width, height)

    ctx.fillStyle = '#0f172a'
    ctx.fillRect(0, 0, width, height)

    ctx.strokeStyle = '#1e293b'
    ctx.lineWidth = 1

    for (let x = 0; x <= domainWidth; x += 1) {
      ctx.beginPath()
      ctx.moveTo(toCanvasX(x), margin.top)
      ctx.lineTo(toCanvasX(x), height - margin.bottom)
      ctx.stroke()
    }

    for (let y = 0; y <= domainHeight; y += 1) {
      ctx.beginPath()
      ctx.moveTo(margin.left, toCanvasY(y))
      ctx.lineTo(width - margin.right, toCanvasY(y))
      ctx.stroke()
    }

    const toolPoints: Point[] = []
    const workpiecePoints: Point[] = []
    const gapValues: number[] = []

    for (let i = 0; i < state.toolProfile.length; i++) {
      const x = (i / state.toolProfile.length) * domainWidth
      toolPoints.push({ x: toCanvasX(x), y: toCanvasY(state.toolProfile[i]) })
      workpiecePoints.push({ x: toCanvasX(x), y: toCanvasY(state.workpieceProfile[i]) })
      gapValues.push(state.workpieceProfile[i] - state.toolProfile[i])
    }

    if (state.currentDensity.length > 0) {
      const maxJ = Math.max(...state.currentDensity, 1)
      for (let i = 0; i < state.currentDensity.length; i++) {
        const x = (i / state.currentDensity.length) * domainWidth
        const j = state.currentDensity[i]
        const intensity = Math.min(j / maxJ, 1)

        const barX = toCanvasX(x)
        const barYTop = toCanvasY(state.toolProfile[i])
        const barYBottom = toCanvasY(state.workpieceProfile[i])
        const barWidth = plotWidth / state.currentDensity.length

        const hue = 210 - intensity * 60
        const saturation = 70 + intensity * 20
        const lightness = 40 + intensity * 20
        ctx.fillStyle = `hsla(${hue}, ${saturation}%, ${lightness}%, ${0.25 + intensity * 0.35})`
        ctx.fillRect(barX, barYTop, barWidth + 1, barYBottom - barYTop)
      }
    }

    if (hoverPosition !== null) {
      const idx = Math.floor((hoverPosition / domainWidth) * state.toolProfile.length)
      const clampedIdx = Math.max(0, Math.min(idx, state.toolProfile.length - 1))
      const gap = gapValues[clampedIdx]
      const currentDensity = state.currentDensity[clampedIdx] || 0
      const fieldEnhancement = state.moduleState.electricField?.fieldEnhancement.values[clampedIdx] || 1

      const x = hoverPosition
      const yTool = state.toolProfile[clampedIdx]
      const yWorkpiece = state.workpieceProfile[clampedIdx]

      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 5])
      ctx.beginPath()
      ctx.moveTo(toCanvasX(x), toCanvasY(yTool))
      ctx.lineTo(toCanvasX(x), toCanvasY(yWorkpiece))
      ctx.stroke()
      ctx.setLineDash([])

      const tooltipX = toCanvasX(x) + 10
      const tooltipY = toCanvasY(yTool) - 10
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)'
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(tooltipX, tooltipY - 70, 160, 65, 6)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = '#e2e8f0'
      ctx.font = '12px system-ui, sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(`间隙: ${gap.toFixed(4)} mm`, tooltipX + 10, tooltipY - 50)
      ctx.fillText(`电流密度: ${currentDensity.toFixed(1)} A/cm²`, tooltipX + 10, tooltipY - 32)
      ctx.fillText(`尖端增强: ${fieldEnhancement.toFixed(2)}x`, tooltipX + 10, tooltipY - 14)
    }

    for (let i = 0; i < toolPoints.length; i += Math.max(1, Math.floor(toolPoints.length / 50))) {
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.3)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(toolPoints[i].x, toolPoints[i].y)
      ctx.lineTo(workpiecePoints[i].x, workpiecePoints[i].y)
      ctx.stroke()
    }

    ctx.strokeStyle = '#3b82f6'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    ctx.beginPath()
    ctx.moveTo(toolPoints[0].x, toolPoints[0].y)
    for (const p of toolPoints) {
      ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()

    const toolGradient = ctx.createLinearGradient(0, margin.top, 0, toCanvasY(0))
    toolGradient.addColorStop(0, '#1e40af')
    toolGradient.addColorStop(1, '#3b82f6')

    ctx.fillStyle = toolGradient
    ctx.beginPath()
    ctx.moveTo(margin.left, toCanvasY(6))
    ctx.lineTo(toolPoints[0].x, toolPoints[0].y)
    for (const p of toolPoints) {
      ctx.lineTo(p.x, p.y)
    }
    ctx.lineTo(width - margin.right, toCanvasY(6))
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = '#ef4444'
    ctx.lineWidth = 3

    ctx.beginPath()
    ctx.moveTo(workpiecePoints[0].x, workpiecePoints[0].y)
    for (const p of workpiecePoints) {
      ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()

    const workpieceGradient = ctx.createLinearGradient(0, toCanvasY(0), 0, height - margin.bottom)
    workpieceGradient.addColorStop(0, '#dc2626')
    workpieceGradient.addColorStop(1, '#991b1b')

    ctx.fillStyle = workpieceGradient
    ctx.beginPath()
    ctx.moveTo(margin.left, toCanvasY(0))
    ctx.lineTo(workpiecePoints[0].x, workpiecePoints[0].y)
    for (const p of workpiecePoints) {
      ctx.lineTo(p.x, p.y)
    }
    ctx.lineTo(width - margin.right, toCanvasY(0))
    ctx.lineTo(width - margin.right, height - margin.bottom)
    ctx.lineTo(margin.left, height - margin.bottom)
    ctx.closePath()
    ctx.fill()

    for (const bubble of state.bubbles) {
      const bx = toCanvasX(bubble.x)
      const by = toCanvasY(bubble.y)
      const br = bubble.radius * Math.min(scaleX, scaleY)

      const bubbleGradient = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, 0, bx, by, br)
      bubbleGradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)')
      bubbleGradient.addColorStop(0.5, 'rgba(200, 230, 255, 0.6)')
      bubbleGradient.addColorStop(1, 'rgba(150, 200, 255, 0.2)')

      ctx.fillStyle = bubbleGradient
      ctx.beginPath()
      ctx.arc(bx, by, br, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    ctx.strokeStyle = '#64748b'
    ctx.lineWidth = 2
    ctx.strokeRect(margin.left, margin.top, plotWidth, plotHeight)

    ctx.fillStyle = '#94a3b8'
    ctx.font = '12px system-ui, sans-serif'
    ctx.textAlign = 'right'

    for (let y = 0; y <= domainHeight; y += 1) {
      ctx.fillText(`${y} mm`, margin.left - 10, toCanvasY(y) + 4)
    }

    ctx.textAlign = 'center'
    for (let x = 0; x <= domainWidth; x += 2) {
      ctx.fillText(`${x} mm`, toCanvasX(x), height - margin.bottom + 20)
    }

    ctx.fillStyle = '#e2e8f0'
    ctx.font = 'bold 14px system-ui, sans-serif'
    ctx.fillText('位置 (mm)', width / 2, height - 15)

    ctx.save()
    ctx.translate(15, height / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText('高度 (mm)', 0, 0)
    ctx.restore()

    ctx.font = '13px system-ui, sans-serif'
    ctx.textAlign = 'left'

    ctx.fillStyle = '#3b82f6'
    ctx.fillRect(margin.left + 10, margin.top + 12, 16, 16)
    ctx.fillStyle = '#e2e8f0'
    ctx.fillText('工具阴极 (-)', margin.left + 32, margin.top + 25)

    ctx.fillStyle = '#ef4444'
    ctx.fillRect(margin.left + 140, margin.top + 12, 16, 16)
    ctx.fillStyle = '#e2e8f0'
    ctx.fillText('工件阳极 (+)', margin.left + 162, margin.top + 25)

    ctx.fillStyle = 'rgba(200, 230, 255, 0.8)'
    ctx.beginPath()
    ctx.arc(margin.left + 310, margin.top + 20, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e2e8f0'
    ctx.fillText('氢气泡', margin.left + 325, margin.top + 25)

    const formingError = state.moduleState.formingError
    if (formingError && formingError.distribution.length > 0) {
      const insetMargin = { left: width - margin.right - 180, top: margin.top + 50 }
      const insetWidth = 150
      const insetHeight = 80

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)'
      ctx.strokeStyle = '#475569'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(insetMargin.left, insetMargin.top, insetWidth, insetHeight, 6)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = '#94a3b8'
      ctx.font = '11px system-ui, sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText('误差分布', insetMargin.left + 10, insetMargin.top + 18)

      const maxAbsError = Math.max(...formingError.distribution.map(e => Math.abs(e)), 0.001)
      const centerY = insetMargin.top + insetHeight / 2
      const errorScale = (insetHeight / 2 - 10) / maxAbsError

      ctx.strokeStyle = '#475569'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(insetMargin.left + 5, centerY)
      ctx.lineTo(insetMargin.left + insetWidth - 5, centerY)
      ctx.stroke()

      ctx.strokeStyle = '#f97316'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      for (let i = 0; i < formingError.distribution.length; i++) {
        const px = insetMargin.left + 5 + (i / formingError.distribution.length) * (insetWidth - 10)
        const py = centerY - formingError.distribution[i] * errorScale
        if (i === 0) {
          ctx.moveTo(px, py)
        } else {
          ctx.lineTo(px, py)
        }
      }
      ctx.stroke()
    }

  }, [state, domainWidth, hoverPosition])

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const margin = { left: 70, right: 30 }
    const plotWidth = rect.width - margin.left - margin.right
    const x = ((e.clientX - rect.left) - margin.left) / plotWidth * domainWidth

    if (x >= 0 && x <= domainWidth) {
      setHoverPosition(x)
    } else {
      setHoverPosition(null)
    }
  }

  const handleMouseLeave = () => {
    setHoverPosition(null)
  }

  return (
    <div className="relative w-full h-full bg-slate-900 rounded-lg overflow-hidden">
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ display: 'block' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      />
    </div>
  )
}
