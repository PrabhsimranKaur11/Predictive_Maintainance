import { MachineOperatingActivityChart } from '@/components/ui/tanstack-charts-tooltip-label-formatter'
import { DEMO_OPERATING_ACTIVITY } from '@/data/mockData'

export function TooltipLabelFormatterDemo() {
  return (
    <MachineOperatingActivityChart
      data={DEMO_OPERATING_ACTIVITY}
      ariaLabel="Machine Operating Activity (Demo)"
    />
  )
}
