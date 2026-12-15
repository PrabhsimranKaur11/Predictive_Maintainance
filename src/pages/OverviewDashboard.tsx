import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Cpu,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { BarRaceChart, type BarRaceDatum } from '@/components/ui/bar-race-chart'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyDatasetNotice } from '@/components/ui/empty-dataset-notice'
import { MachineOperatingActivityChart } from '@/components/ui/tanstack-charts-tooltip-label-formatter'
import { useDataset } from '@/context/DatasetContext'
import type {
  MachineStatus,
} from '@/types/maintenance'

type SortField = 'id' | 'temperatureC' | 'rotationalSpeedRpm' | 'torqueNm' | 'toolWearMin' | 'failureProbability'

export function OverviewDashboard() {
  const navigate = useNavigate()
  const {
    machines,
    setMachines,
    operatingActivity: activity,
    alerts,
    isLoading: loading,
    isLiveBackend,
    isLoaded,
    datasetLabel,
  } = useDataset()

  // Filters & table state
  const [selectedTrendMachine, setSelectedTrendMachine] = React.useState<string>('ALL')
  const [trendRange, setTrendRange] = React.useState<'6h' | '12h'>('12h')
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | MachineStatus>('ALL')
  const [sortField, setSortField] = React.useState<SortField>('failureProbability')
  const [sortAsc, setSortAsc] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const pageSize = 5

  // Demo ranking update trigger to demonstrate animated bar race & rolling counters
  const handleSimulateRiskShift = () => {
    setMachines((prev) => {
      const rankedBefore = [...prev].sort((a, b) => b.failureProbability - a.failureProbability)
      const rankMap = new Map(rankedBefore.map((m, i) => [m.id, i + 1]))

      return prev.map((m) => {
        const delta = Math.round((Math.random() - 0.45) * 14)
        const nextProb = Math.max(4, Math.min(98, m.failureProbability + delta))
        const nextStatus: MachineStatus =
          nextProb >= 70 ? 'Critical' : nextProb >= 30 ? 'Warning' : 'Healthy'
        return {
          ...m,
          previousRank: rankMap.get(m.id) ?? m.previousRank,
          failureProbability: nextProb,
          status: nextStatus,
        }
      })
    })
  }

  // KPI metrics
  const totalCount = machines.length
  const healthyCount = machines.filter((m) => m.status === 'Healthy').length
  const atRiskCount = machines.filter((m) => m.status !== 'Healthy').length
  const predictedFailuresCount = machines.filter((m) => m.failureProbability >= 70).length

  const donutData = React.useMemo(() => {
    const healthy = machines.filter((m) => m.status === 'Healthy').length
    const warning = machines.filter((m) => m.status === 'Warning').length
    const critical = machines.filter((m) => m.status === 'Critical').length
    return [
      { name: 'Healthy', value: healthy, color: '#10B981' },
      { name: 'Warning', value: warning, color: '#F59E0B' },
      { name: 'Critical', value: critical, color: '#EF4444' },
    ]
  }, [machines])

  const trendData = React.useMemo(() => {
    if (machines.length === 0) return []
    const sliceCount = trendRange === '6h' ? 6 : 12

    if (selectedTrendMachine !== 'ALL') {
      const target = machines.find((m) => m.id === selectedTrendMachine)
      if (!target) return []
      return target.history.slice(-sliceCount).map((pt) => ({
        time: pt.timestamp,
        probability: pt.failureProbability,
      }))
    }

    const baseHistory = machines[0]?.history.slice(-sliceCount) ?? []
    return baseHistory.map((pt, idx) => {
      const offsetIdx = (machines[0]?.history.length ?? 0) - sliceCount + idx
      const avg =
        machines.reduce(
          (acc, m) => acc + (m.history[offsetIdx]?.failureProbability ?? m.failureProbability),
          0
        ) / machines.length
      return {
        time: pt.timestamp,
        probability: Number(avg.toFixed(1)),
      }
    })
  }, [machines, selectedTrendMachine, trendRange])

  const barRaceData = React.useMemo<BarRaceDatum[]>(
    () =>
      machines.map((m) => ({
        id: m.id,
        label: m.id,
        value: m.failureProbability,
        previousRank: m.previousRank,
        status: m.status,
        meta: m.name,
      })),
    [machines]
  )

  const filteredMachines = React.useMemo(() => {
    const base =
      statusFilter === 'ALL' ? machines : machines.filter((m) => m.status === statusFilter)
    return [...base].sort((a, b) => {
      const valA = a[sortField]
      const valB = b[sortField]
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA)
      }
      return sortAsc ? Number(valA) - Number(valB) : Number(valB) - Number(valA)
    })
  }, [machines, statusFilter, sortField, sortAsc])

  const totalPages = Math.max(1, Math.ceil(filteredMachines.length / pageSize))
  const pagedMachines = filteredMachines.slice((page - 1) * pageSize, page * pageSize)

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((a) => !a)
    } else {
      setSortField(field)
      setSortAsc(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-[#94A3B8]">
        Loading industrial telemetry...
      </div>
    )
  }

  if (!isLoaded) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Industrial Intelligence Dashboard
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Monitor machine conditions, predict failures, and optimize maintenance operations.
          </p>
        </div>
        <EmptyDatasetNotice />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Industrial Intelligence Dashboard
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Monitor machine conditions, predict failures, and optimize maintenance operations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isLiveBackend ? 'healthy' : 'cyan'}>
            {isLiveBackend ? `Live Colab ML (${datasetLabel})` : `Uploaded CSV (${datasetLabel})`}
          </Badge>
          <Button variant="secondary" size="sm" onClick={() => navigate('/upload')}>
            Upload New CSV
          </Button>
        </div>
      </div>

      {/* Section A: KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8]">Total Machines Monitored</span>
              <Cpu className="h-4 w-4 text-[#22D3EE]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-[#F8FAFC]">{totalCount}</span>
              <Badge variant="cyan">Active Fleet</Badge>
            </div>
            <p className="mt-1.5 text-[11px] text-[#94A3B8]">
              Milling centers across L / M / H quality tiers
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8]">Healthy Machines</span>
              <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-[#10B981]">{healthyCount}</span>
              <Badge variant="healthy">
                {totalCount > 0 ? Math.round((healthyCount / totalCount) * 100) : 0}% Nominal
              </Badge>
            </div>
            <p className="mt-1.5 text-[11px] text-[#94A3B8]">
              Failure probability below 30% threshold
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8]">Machines at Risk</span>
              <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-[#F59E0B]">{atRiskCount}</span>
              <Badge variant="warning">Attention Needed</Badge>
            </div>
            <p className="mt-1.5 text-[11px] text-[#94A3B8]">
              Includes Warning (30–70%) & Critical (≥70%)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8]">Predicted Failures</span>
              <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-[#EF4444]">
                {predictedFailuresCount}
              </span>
              <Badge variant="critical">High Risk (≥ 70%)</Badge>
            </div>
            <p className="mt-1.5 text-[11px] text-[#94A3B8]">
              Immediate tool replacement or load reduction
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Sections D & E: BarRaceChart (Failure Risk Ranking) + TanStack Operating Activity */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-6">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Machine Failure Risk Ranking</CardTitle>
              <CardDescription>
                Top 6 highest-risk machines ranked by failure probability (Demo Data)
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSimulateRiskShift}
              title="Simulate updated sensor cycle to observe rank transitions"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Simulate Cycle
            </Button>
          </CardHeader>
          <CardContent>
            <BarRaceChart
              data={barRaceData}
              topN={6}
              formatValue={(v) => `${v}%`}
              onSelectItem={(item) => navigate(`/machines/${item.id}`)}
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle>Machine Operating Activity</CardTitle>
            <CardDescription>
              Daily normal vs. high-risk operating hours with grouped inspection tooltip
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MachineOperatingActivityChart data={activity} height={290} />
          </CardContent>
        </Card>
      </section>

      {/* Sections B & C: Machine Health Distribution + Failure Risk Trend */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-4">
          <CardHeader>
            <CardTitle>Machine Health Distribution</CardTitle>
            <CardDescription>Fleet breakdown by operational status</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="#0B1120" strokeWidth={2} />
                    ))}
                  </Pie>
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
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
              {donutData.map((d) => {
                const pct = totalCount > 0 ? Math.round((d.value / totalCount) * 100) : 0
                return (
                  <div
                    key={d.name}
                    className="rounded border border-[#263449] bg-[#111827] px-2 py-1.5"
                  >
                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#94A3B8]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: d.color }}
                      />
                      {d.name}
                    </div>
                    <div className="mt-0.5 font-mono font-semibold text-[#F8FAFC]">
                      {d.value} ({pct}%)
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-8">
          <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Failure Risk Trend</CardTitle>
              <CardDescription>Predicted failure probability trajectory over time</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedTrendMachine}
                onChange={(e) => setSelectedTrendMachine(e.target.value)}
                aria-label="Filter trend by machine"
                className="h-7 rounded border border-[#263449] bg-[#0B1120] px-2 text-xs text-[#F8FAFC] focus:border-[#22D3EE] focus:outline-none"
              >
                <option value="ALL">Fleet Average</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded border border-[#263449] bg-[#0B1120] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTrendRange('6h')}
                  className={`rounded px-2 py-0.5 cursor-pointer ${
                    trendRange === '6h' ? 'bg-[#1E293B] text-[#22D3EE]' : 'text-[#94A3B8]'
                  }`}
                >
                  Last 6h
                </button>
                <button
                  type="button"
                  onClick={() => setTrendRange('12h')}
                  className={`rounded px-2 py-0.5 cursor-pointer ${
                    trendRange === '12h' ? 'bg-[#1E293B] text-[#22D3EE]' : 'text-[#94A3B8]'
                  }`}
                >
                  Last 12h
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#263449" strokeDasharray="3 3" />
                  <XAxis dataKey="time" stroke="#94A3B8" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} unit="%" />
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
                    formatter={(val) => [`${val}%`, 'Failure Risk']}
                  />
                  <Line
                    type="monotone"
                    dataKey="probability"
                    stroke="#22D3EE"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#22D3EE' }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Section F: Recent Machine Alerts */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Machine Alerts</CardTitle>
            <CardDescription>Condition-triggered anomalies and recommended actions</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/recommendations')}>
            View Maintenance Advisor
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#263449] text-[#94A3B8]">
                  <th className="py-2 pr-4 font-medium">Machine ID</th>
                  <th className="py-2 pr-4 font-medium">Detected Issue</th>
                  <th className="py-2 pr-4 font-medium">Severity</th>
                  <th className="py-2 pr-4 font-medium">Timestamp</th>
                  <th className="py-2 font-medium">Recommended Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263449]/60">
                {alerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-[#1E293B]/40">
                    <td className="py-2.5 pr-4 font-mono font-semibold text-[#22D3EE]">
                      <button
                        type="button"
                        onClick={() => navigate(`/machines/${alert.machineId}`)}
                        className="hover:underline cursor-pointer"
                      >
                        {alert.machineId}
                      </button>
                    </td>
                    <td className="py-2.5 pr-4 text-[#F8FAFC]">{alert.issue}</td>
                    <td className="py-2.5 pr-4">
                      <Badge variant={alert.severity === 'Critical' ? 'critical' : 'warning'}>
                        {alert.severity}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#94A3B8]">{alert.timestamp}</td>
                    <td className="py-2.5 font-medium text-[#F8FAFC]">{alert.recommendedAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Section G: Machine Overview Table */}
      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle>Machine Overview Table</CardTitle>
            <CardDescription>Live telemetry snapshot across monitored milling units</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {(['ALL', 'Healthy', 'Warning', 'Critical'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st)
                  setPage(1)
                }}
                className={`rounded border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  statusFilter === st
                    ? 'border-[#22D3EE]/50 bg-[#22D3EE]/10 text-[#22D3EE]'
                    : 'border-[#263449] bg-[#111827] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#263449] text-[#94A3B8]">
                  {(
                    [
                      ['id', 'Machine ID'],
                      ['temperatureC', 'Temperature'],
                      ['rotationalSpeedRpm', 'Speed (RPM)'],
                      ['torqueNm', 'Torque (Nm)'],
                      ['toolWearMin', 'Tool Wear'],
                      ['failureProbability', 'Failure Prob.'],
                    ] as [SortField, string][]
                  ).map(([field, label]) => (
                    <th key={field} className="py-2 pr-4 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort(field)}
                        className="inline-flex items-center gap-1 hover:text-[#F8FAFC] cursor-pointer"
                      >
                        {label}
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  ))}
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263449]/60">
                {pagedMachines.map((m) => (
                  <tr key={m.id} className="hover:bg-[#1E293B]/40">
                    <td className="py-2.5 pr-4 font-mono font-semibold text-[#F8FAFC]">{m.id}</td>
                    <td className="py-2.5 pr-4 font-mono">{m.temperatureC} °C</td>
                    <td className="py-2.5 pr-4 font-mono">{m.rotationalSpeedRpm} RPM</td>
                    <td className="py-2.5 pr-4 font-mono">{m.torqueNm} Nm</td>
                    <td className="py-2.5 pr-4 font-mono">{m.toolWearMin} min</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold">
                      <span
                        className={
                          m.failureProbability >= 70
                            ? 'text-[#EF4444]'
                            : m.failureProbability >= 30
                            ? 'text-[#F59E0B]'
                            : 'text-[#10B981]'
                        }
                      >
                        {m.failureProbability}%
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge
                        variant={
                          m.status === 'Critical'
                            ? 'critical'
                            : m.status === 'Warning'
                            ? 'warning'
                            : 'healthy'
                        }
                      >
                        {m.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/machines/${m.id}`)}
                      >
                        View Details
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="mt-4 flex items-center justify-between border-t border-[#263449] pt-3 text-xs text-[#94A3B8]">
            <span>
              Showing {pagedMachines.length} of {filteredMachines.length} machines
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="font-mono">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
