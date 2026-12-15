import * as React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface BarRaceDatum {
  id: string
  label: string
  value: number
  previousRank?: number
  color?: string
  status?: 'Healthy' | 'Warning' | 'Critical'
  meta?: string
}

export interface BarRaceChartProps {
  data: BarRaceDatum[]
  topN?: number
  sortOrder?: 'desc' | 'asc'
  maxValue?: number
  formatValue?: (value: number) => string
  ariaLabel?: string
  emptyMessage?: string
  className?: string
  onSelectItem?: (item: BarRaceDatum) => void
}

function RollingCounter({
  value,
  formatValue,
  reducedMotion,
}: {
  value: number
  formatValue: (v: number) => string
  reducedMotion: boolean
}) {
  const [displayValue, setDisplayValue] = React.useState(value)
  const prevValueRef = React.useRef(value)

  React.useEffect(() => {
    if (reducedMotion) {
      setDisplayValue(value)
      prevValueRef.current = value
      return
    }
    const start = prevValueRef.current
    const end = value
    if (start === end) return

    const duration = 420
    const startTime = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const elapsed = now - startTime
      const t = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplayValue(start + (end - start) * eased)
      if (t < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        prevValueRef.current = end
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [value, reducedMotion])

  return <span className="font-mono tabular-nums">{formatValue(Math.round(displayValue))}</span>
}

function getRiskBarColor(item: BarRaceDatum): string {
  if (item.color) return item.color
  if (item.status === 'Critical' || item.value >= 70) return 'var(--chart-5, #EF4444)'
  if (item.status === 'Warning' || item.value >= 30) return 'var(--chart-3, #F59E0B)'
  return 'var(--chart-4, #10B981)'
}

function getStatusDotColor(item: BarRaceDatum): string {
  if (item.status === 'Critical' || item.value >= 70) return 'bg-[#EF4444]'
  if (item.status === 'Warning' || item.value >= 30) return 'bg-[#F59E0B]'
  return 'bg-[#10B981]'
}

export function BarRaceChart({
  data,
  topN = 6,
  sortOrder = 'desc',
  maxValue = 100,
  formatValue = (v) => `${v}%`,
  ariaLabel = 'Machine Failure Risk Ranking',
  emptyMessage = 'No machine ranking data available.',
  className,
  onSelectItem,
}: BarRaceChartProps) {
  const prefersReducedMotion = useReducedMotion() ?? false

  const rankedData = React.useMemo(() => {
    const sorted = [...data].sort((a, b) =>
      sortOrder === 'desc' ? b.value - a.value : a.value - b.value
    )
    return sorted.slice(0, topN)
  }, [data, sortOrder, topN])

  const effectiveMax = React.useMemo(() => {
    if (maxValue > 0) return maxValue
    const maxItem = rankedData.reduce((acc, d) => Math.max(acc, d.value), 0)
    return maxItem > 0 ? maxItem : 100
  }, [maxValue, rankedData])

  if (rankedData.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-md border border-dashed border-[#263449] bg-[#111827]/60 text-xs text-[#94A3B8]">
        {emptyMessage}
      </div>
    )
  }

  return (
    <div className={cn('space-y-2.5', className)} role="region" aria-label={ariaLabel}>
      <div className="space-y-2">
        {rankedData.map((item, idx) => {
          const currentRank = idx + 1
          const rankDelta =
            typeof item.previousRank === 'number' ? item.previousRank - currentRank : 0
          const widthPct = Math.max(2, Math.min(100, (item.value / effectiveMax) * 100))
          const barColor = getRiskBarColor(item)
          const isHighRisk = item.value >= 70 || item.status === 'Critical'

          return (
            <motion.div
              key={item.id}
              layout={!prefersReducedMotion}
              transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: 'easeOut' }}
              onClick={onSelectItem ? () => onSelectItem(item) : undefined}
              className={cn(
                'group rounded-md border px-3 py-2 transition-colors',
                isHighRisk
                  ? 'border-[#EF4444]/30 bg-[#1E293B]/75'
                  : 'border-[#263449] bg-[#111827]/70',
                onSelectItem && 'cursor-pointer hover:border-[#22D3EE]/50'
              )}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="w-5 font-mono text-[11px] font-semibold text-[#94A3B8]">
                    #{currentRank}
                  </span>
                  <span
                    className={cn('h-2 w-2 shrink-0 rounded-full', getStatusDotColor(item))}
                    aria-hidden="true"
                  />
                  <span className="truncate font-mono font-semibold text-[#F8FAFC]">
                    {item.label}
                  </span>
                  {item.meta && (
                    <span className="hidden truncate text-[11px] text-[#94A3B8] sm:inline">
                      {item.meta}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 text-[11px] font-mono',
                      rankDelta > 0
                        ? 'text-[#EF4444]'
                        : rankDelta < 0
                        ? 'text-[#10B981]'
                        : 'text-[#64748B]'
                    )}
                    title={
                      rankDelta > 0
                        ? `Moved up ${rankDelta} rank(s)`
                        : rankDelta < 0
                        ? `Moved down ${Math.abs(rankDelta)} rank(s)`
                        : 'Unchanged rank'
                    }
                  >
                    {rankDelta > 0 ? (
                      <>
                        <ArrowUp className="h-3 w-3" />
                        {rankDelta}
                      </>
                    ) : rankDelta < 0 ? (
                      <>
                        <ArrowDown className="h-3 w-3" />
                        {Math.abs(rankDelta)}
                      </>
                    ) : (
                      <Minus className="h-3 w-3" />
                    )}
                  </span>

                  <span
                    className={cn(
                      'w-11 text-right text-xs font-semibold',
                      isHighRisk
                        ? 'text-[#EF4444]'
                        : item.value >= 30
                        ? 'text-[#F59E0B]'
                        : 'text-[#10B981]'
                    )}
                  >
                    <RollingCounter
                      value={item.value}
                      formatValue={formatValue}
                      reducedMotion={prefersReducedMotion}
                    />
                  </span>
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-sm bg-[#0B1120]">
                <motion.div
                  className="h-full rounded-sm"
                  initial={false}
                  animate={{ width: `${widthPct}%` }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: 'easeOut' }}
                  style={{ backgroundColor: barColor }}
                />
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Accessible data table for screen readers */}
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Machine</th>
            <th>Failure Probability</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rankedData.map((item, idx) => (
            <tr key={item.id}>
              <td>{idx + 1}</td>
              <td>{item.label}</td>
              <td>{formatValue(item.value)}</td>
              <td>{item.status ?? (item.value >= 70 ? 'Critical' : item.value >= 30 ? 'Warning' : 'Healthy')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
