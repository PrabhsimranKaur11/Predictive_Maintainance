import * as React from 'react'
import { BarRaceChart, type BarRaceDatum } from '@/components/ui/bar-race-chart'
import { DEMO_MACHINES } from '@/data/mockData'

export function BarRaceChartDemo() {
  const [data] = React.useState<BarRaceDatum[]>(() =>
    DEMO_MACHINES.map((m) => ({
      id: m.id,
      label: m.id,
      value: m.failureProbability,
      previousRank: m.previousRank,
      status: m.status,
      meta: m.name,
    }))
  )

  return (
    <BarRaceChart
      data={data}
      topN={6}
      formatValue={(v) => `${v}%`}
      ariaLabel="Machine Failure Risk Ranking (Demo)"
    />
  )
}
