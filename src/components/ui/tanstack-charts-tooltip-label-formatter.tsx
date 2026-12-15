import * as React from 'react'
import { barY, defineChart, stack } from '@tanstack/charts'
import { motion } from '@tanstack/charts/motion'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { RendererChart } from '@tanstack/react-charts/tooltip'
import type { OperatingActivityPoint } from '@/types/maintenance'

export interface OperatingActivityRow {
  date: string
  dateLabel: string
  category: 'Normal Operating Activity' | 'High-Risk Operating Activity'
  value: number
}

export interface MachineOperatingActivityChartProps {
  data: OperatingActivityPoint[]
  height?: number
  ariaLabel?: string
}

const CATEGORY_ORDER: OperatingActivityRow['category'][] = [
  'Normal Operating Activity',
  'High-Risk Operating Activity',
]

const CATEGORY_COLORS: Record<OperatingActivityRow['category'], string> = {
  'Normal Operating Activity': '#10B981', // --chart-4 Emerald
  'High-Risk Operating Activity': '#EF4444', // --chart-5 Red
}

function formatDateLabel(rawDate: string): string {
  const parsed = new Date(`${rawDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return rawDate
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function MachineOperatingActivityChart({
  data,
  height = 280,
  ariaLabel = 'Machine Operating Activity',
}: MachineOperatingActivityChartProps) {
  const flattenedRows = React.useMemo<OperatingActivityRow[]>(() => {
    const rows: OperatingActivityRow[] = []
    for (const point of data) {
      const dateLabel = formatDateLabel(point.date)
      rows.push({
        date: point.date,
        dateLabel,
        category: 'Normal Operating Activity',
        value: point.normalActivity,
      })
      rows.push({
        date: point.date,
        dateLabel,
        category: 'High-Risk Operating Activity',
        value: point.highRiskActivity,
      })
    }
    return rows
  }, [data])

  const chartDefinition = React.useMemo(() => {
    return defineChart(
      {
        marks: [
          barY(flattenedRows, {
            x: (d) => d.dateLabel,
            y: (d) => d.value,
            color: (d) => d.category,
            layout: stack({ order: CATEGORY_ORDER }),
            inset: 2,
            radius: 2,
          }),
        ],
        scales: {
          x: {
            scale: scaleBand().padding(0.25),
          },
          y: {
            scale: scaleLinear(),
            nice: true,
            grid: true,
          },
        },
        color: {
          domain: CATEGORY_ORDER,
          range: [
            CATEGORY_COLORS['Normal Operating Activity'],
            CATEGORY_COLORS['High-Risk Operating Activity'],
          ],
        },
        theme: {
          background: 'transparent',
          text: '#94A3B8',
          axisLine: '#263449',
          gridLine: '#263449',
        },
      },
      {
        tooltip: {
          use: tooltip,
          placement: 'top',
          offset: 10,
        },
      }
    )
  }, [flattenedRows])

  const motionRenderer = React.useMemo(
    () =>
      motion<OperatingActivityRow, string, number>({
        initial: true,
        respectReducedMotion: true,
      }),
    []
  )

  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-[#263449] bg-[#111827]/60 text-xs text-[#94A3B8]">
        No operating activity telemetry available.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-4 text-xs text-[#94A3B8]">
        {CATEGORY_ORDER.map((category) => (
          <div key={category} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: CATEGORY_COLORS[category] }}
            />
            <span>{category}</span>
          </div>
        ))}
      </div>

      <div className="w-full overflow-hidden">
        <RendererChart
          ariaLabel={ariaLabel}
          definition={chartDefinition}
          height={height}
          renderer={motionRenderer}
          renderTooltipBody={({ points }) => {
            if (!points || points.length === 0) return null
            const rawDate = String(points[0]?.datum?.date ?? '')
            const dateLabel = String(points[0]?.datum?.dateLabel ?? points[0]?.x ?? '')
            const sortedPoints = [...points].sort((a, b) => {
              const catA = String(a.datum?.category ?? '') as OperatingActivityRow['category']
              const catB = String(b.datum?.category ?? '') as OperatingActivityRow['category']
              return CATEGORY_ORDER.indexOf(catA) - CATEGORY_ORDER.indexOf(catB)
            })

            return (
              <div className="min-w-[210px] rounded-md border border-[#263449] bg-[#111827] px-3 py-2 text-xs text-[#F8FAFC] shadow-lg">
                <div className="mb-1.5 border-b border-[#263449] pb-1 font-mono text-[11px] font-semibold text-[#22D3EE]">
                  {dateLabel} ({rawDate})
                </div>
                <div className="space-y-1">
                  {sortedPoints.map((pt, idx) => {
                    const cat = (pt.datum?.category ?? 'Normal Operating Activity') as OperatingActivityRow['category']
                    const val = Number(pt.datum?.value ?? pt.y ?? 0)
                    const color = CATEGORY_COLORS[cat] ?? '#22D3EE'
                    return (
                      <div key={`${cat}-${idx}`} className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5" style={{ color }}>
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="font-medium">{cat}</span>
                        </span>
                        <span className="font-mono font-semibold text-[#F8FAFC]">
                          {val} hrs
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          }}
        />
      </div>
    </div>
  )
}
