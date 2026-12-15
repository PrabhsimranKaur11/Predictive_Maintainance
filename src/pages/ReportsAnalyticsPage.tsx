import * as React from 'react'
import { Download, Printer } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyDatasetNotice } from '@/components/ui/empty-dataset-notice'
import { useDataset } from '@/context/DatasetContext'

export function ReportsAnalyticsPage() {
  const { machines, modelStatus, isLoaded } = useDataset()
  const [selectedMachine, setSelectedMachine] = React.useState('ALL')

  const visibleMachines =
    selectedMachine === 'ALL' ? machines : machines.filter((m) => m.id === selectedMachine)

  const handleExportCsv = () => {
    const header = 'Machine ID,Product ID,Quality,Temp(C),Speed(RPM),Torque(Nm),Wear(min),FailureProb(%),Status,Action\n'
    const rows = visibleMachines
      .map(
        (m) =>
          `${m.id},${m.productId},${m.buildQuality},${m.temperatureC},${m.rotationalSpeedRpm},${m.torqueNm},${m.toolWearMin},${m.failureProbability},${m.status},${m.recommendedAction}`
      )
      .join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'predictive_maintenance_report.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!isLoaded) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Reports & Analytics
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Export fleet diagnostics, anomaly summaries, and maintenance records.
          </p>
        </div>
        <EmptyDatasetNotice title="Upload a CSV to Generate Reports & Exports" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Reports & Analytics
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Export fleet diagnostics, anomaly summaries, and maintenance records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMachine}
            onChange={(e) => setSelectedMachine(e.target.value)}
            aria-label="Filter report by machine"
            className="h-8 rounded border border-[#263449] bg-[#0B1120] px-2.5 text-xs text-[#F8FAFC]"
          >
            <option value="ALL">All Machines</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Export PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Fleet Summary</CardTitle>
            <CardDescription>Monitored scope</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Machines Included:</span>
              <span className="font-mono font-semibold">{visibleMachines.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Critical Risk:</span>
              <span className="font-mono font-semibold text-[#EF4444]">
                {visibleMachines.filter((m) => m.status === 'Critical').length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Anomalies Flagged:</span>
              <span className="font-mono font-semibold text-[#F59E0B]">
                {visibleMachines.filter((m) => m.isAnomaly).length}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Model Evaluation Status</CardTitle>
              <CardDescription>Metrics reported only from connected ML backend</CardDescription>
            </div>
            <Badge variant="warning">{modelStatus?.status ?? 'Demo Mode'}</Badge>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
            {(['accuracy', 'precision', 'recall', 'f1Score', 'rocAuc'] as const).map((k) => (
              <div key={k} className="rounded border border-[#263449] bg-[#111827] p-2.5">
                <div className="text-[10px] uppercase text-[#94A3B8]">{k}</div>
                <div className="mt-1 font-mono text-xs font-semibold text-[#F8FAFC]">
                  {modelStatus?.metrics[k] ?? 'Not evaluated'}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Exportable Fleet Diagnostic Table</CardTitle>
          <CardDescription>Filtered telemetry and maintenance recommendations</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#263449] text-[#94A3B8]">
                  <th className="py-2 pr-4 font-medium">Machine ID</th>
                  <th className="py-2 pr-4 font-medium">Regime</th>
                  <th className="py-2 pr-4 font-medium">Torque</th>
                  <th className="py-2 pr-4 font-medium">Tool Wear</th>
                  <th className="py-2 pr-4 font-medium">Failure Prob.</th>
                  <th className="py-2 font-medium">Recommended Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263449]/60">
                {visibleMachines.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-4 font-mono font-semibold">{m.id}</td>
                    <td className="py-2 pr-4 text-[#94A3B8]">{m.cluster}</td>
                    <td className="py-2 pr-4 font-mono">{m.torqueNm} Nm</td>
                    <td className="py-2 pr-4 font-mono">{m.toolWearMin} min</td>
                    <td className="py-2 pr-4 font-mono font-semibold">{m.failureProbability}%</td>
                    <td className="py-2 text-[#22D3EE]">{m.recommendedAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
