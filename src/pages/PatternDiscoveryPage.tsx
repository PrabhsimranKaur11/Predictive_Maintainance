import {
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyDatasetNotice } from '@/components/ui/empty-dataset-notice'
import { useDataset } from '@/context/DatasetContext'
import type { MachineRecord } from '@/types/maintenance'

export function PatternDiscoveryPage() {
  const { machines, clusters, associationRules: rules, isLoaded } = useDataset()

  const anomalies = machines.filter((m) => m.isAnomaly)
  const normalObs = machines.filter((m) => !m.isAnomaly)

  const clusterColor = (regime: MachineRecord['cluster']) => {
    if (regime === 'High Wear') return '#EF4444'
    if (regime === 'High Load') return '#F59E0B'
    return '#10B981'
  }

  if (!isLoaded) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Machine Pattern Discovery
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Unsupervised operating regime segmentation (K-Means), outlier detection (DBSCAN), and FP-Growth association rules.
          </p>
        </div>
        <EmptyDatasetNotice title="Upload a CSV to Discover Operating Regimes & Anomalies" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
          Machine Pattern Discovery
        </h1>
        <p className="text-xs text-[#94A3B8]">
          Unsupervised operating regime segmentation (K-Means), outlier detection (DBSCAN), and FP-Growth association rules.
        </p>
      </div>

      {/* Section A: K-Means Clustering */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle>K-Means Operating Regimes (Torque vs. Tool Wear)</CardTitle>
            <CardDescription>
              Machines grouped into Normal Operation, High Load, and High Wear regimes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
                  <CartesianGrid stroke="#263449" strokeDasharray="3 3" />
                  <XAxis type="number" dataKey="toolWearMin" name="Tool Wear" unit=" min" stroke="#94A3B8" fontSize={11} />
                  <YAxis type="number" dataKey="torqueNm" name="Torque" unit=" Nm" stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#263449',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    itemStyle={{ color: '#F8FAFC' }}
                    labelStyle={{ color: '#22D3EE', fontWeight: 600 }}
                  />
                  <Scatter name="Machines" data={machines}>
                    {machines.map((m) => (
                      <Cell key={m.id} fill={clusterColor(m.cluster)} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>Cluster Profiles</CardTitle>
            <CardDescription>Average sensor telemetry per discovered regime</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {clusters.map((c) => (
              <div
                key={c.regime}
                className="rounded-md border border-[#263449] bg-[#111827] p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-[#F8FAFC]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                    {c.regime}
                  </div>
                  <Badge variant="muted">{c.machineCount} machines</Badge>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-[#94A3B8]">
                  <div>Avg Torque: <span className="font-mono text-[#F8FAFC]">{c.avgTorqueNm} Nm</span></div>
                  <div>Avg Wear: <span className="font-mono text-[#F8FAFC]">{c.avgToolWearMin} min</span></div>
                  <div>Avg Speed: <span className="font-mono text-[#F8FAFC]">{c.avgSpeedRpm} RPM</span></div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Section B: DBSCAN Anomaly Detection */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>DBSCAN Anomaly Detection</CardTitle>
              <CardDescription>Density-based separation of normal vs. outlier telemetry</CardDescription>
            </div>
            <Badge variant="critical">{anomalies.length} Outliers Detected</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
                  <CartesianGrid stroke="#263449" strokeDasharray="3 3" />
                  <XAxis type="number" dataKey="rotationalSpeedRpm" name="Speed" unit=" RPM" stroke="#94A3B8" fontSize={11} />
                  <YAxis type="number" dataKey="temperatureC" name="Temp" unit=" °C" stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#263449',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    itemStyle={{ color: '#F8FAFC' }}
                    labelStyle={{ color: '#22D3EE', fontWeight: 600 }}
                  />
                  <Scatter name="Normal" data={normalObs} fill="#3B82F6" />
                  <Scatter name="Anomalies" data={anomalies} fill="#EF4444" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle>Flagged Anomalous Machines</CardTitle>
            <CardDescription>Sensor readings isolated as multivariate outliers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#263449] text-[#94A3B8]">
                    <th className="py-2 pr-4 font-medium">Machine</th>
                    <th className="py-2 pr-4 font-medium">Temp</th>
                    <th className="py-2 pr-4 font-medium">Speed</th>
                    <th className="py-2 pr-4 font-medium">Torque</th>
                    <th className="py-2 font-medium">Wear</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#263449]/60">
                  {anomalies.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 pr-4 font-mono font-semibold text-[#EF4444]">{m.id}</td>
                      <td className="py-2 pr-4 font-mono">{m.temperatureC} °C</td>
                      <td className="py-2 pr-4 font-mono">{m.rotationalSpeedRpm} RPM</td>
                      <td className="py-2 pr-4 font-mono">{m.torqueNm} Nm</td>
                      <td className="py-2 font-mono">{m.toolWearMin} min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Section C: FP-Growth Association Rules */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>FP-Growth Association Rules</CardTitle>
            <CardDescription>
              Discovered sensor combinations preceding elevated failure risk
            </CardDescription>
          </div>
          <Badge variant="muted">Demonstration Rules</Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#263449] text-[#94A3B8]">
                  <th className="py-2 pr-4 font-medium">Antecedent (Condition)</th>
                  <th className="py-2 pr-4 font-medium">Consequent (Outcome)</th>
                  <th className="py-2 pr-4 font-medium">Support</th>
                  <th className="py-2 pr-4 font-medium">Confidence</th>
                  <th className="py-2 font-medium">Lift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263449]/60">
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#F8FAFC]">{r.antecedent}</td>
                    <td className="py-2.5 pr-4 text-[#EF4444]">{r.consequent}</td>
                    <td className="py-2.5 pr-4 font-mono">{(r.support * 100).toFixed(1)}%</td>
                    <td className="py-2.5 pr-4 font-mono">{(r.confidence * 100).toFixed(1)}%</td>
                    <td className="py-2.5 font-mono font-semibold text-[#22D3EE]">{r.lift}×</td>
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
