import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ExternalLink, Play, RotateCcw, Sliders } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyDatasetNotice } from '@/components/ui/empty-dataset-notice'
import { useDataset } from '@/context/DatasetContext'
import {
  classifyMachineStatus,
  computeEngineeredFeatures,
  REFERENCE_AIR_TEMP_C,
  suggestDemoMaintenanceAction,
} from '@/lib/physics'
import { simulateSensorPrediction } from '@/services/api'
import type { BuildQuality } from '@/types/maintenance'

export function MachineMonitoringPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''

  const { machines, isLoaded } = useDataset()
  const [query, setQuery] = React.useState(initialQuery)
  const [qualityFilter, setQualityFilter] = React.useState<'ALL' | BuildQuality>('ALL')

  // Interactive Sensor Simulator state
  const [simTempC, setSimTempC] = React.useState(37.5)
  const [simRpm, setSimRpm] = React.useState(1340)
  const [simTorque, setSimTorque] = React.useState(56.0)
  const [simWear, setSimWear] = React.useState(185)
  const [simQuality, setSimQuality] = React.useState<BuildQuality>('L')
  const [simProb, setSimProb] = React.useState<number>(72)
  const [simIsDemo, setSimIsDemo] = React.useState(true)
  const [simLoading, setSimLoading] = React.useState(false)

  const engineered = React.useMemo(
    () =>
      computeEngineeredFeatures(
        simTempC,
        REFERENCE_AIR_TEMP_C,
        simRpm,
        simTorque,
        simWear
      ),
    [simTempC, simRpm, simTorque, simWear]
  )

  const handleRunSimulation = React.useCallback(async () => {
    setSimLoading(true)
    const res = await simulateSensorPrediction({
      temperatureC: simTempC,
      airTemperatureC: REFERENCE_AIR_TEMP_C,
      rotationalSpeedRpm: simRpm,
      torqueNm: simTorque,
      toolWearMin: simWear,
      buildQuality: simQuality,
    })
    setSimProb(res.failureProbability)
    setSimIsDemo(res.isDemoPrediction)
    setSimLoading(false)
  }, [simTempC, simRpm, simTorque, simWear, simQuality])

  React.useEffect(() => {
    handleRunSimulation()
  }, [handleRunSimulation])

  const handleResetSensors = () => {
    setSimTempC(33.5)
    setSimRpm(1550)
    setSimTorque(39.0)
    setSimWear(65)
    setSimQuality('M')
  }

  const filtered = React.useMemo(() => {
    return machines.filter((m) => {
      const matchesQ =
        !query ||
        m.id.toLowerCase().includes(query.toLowerCase()) ||
        m.name.toLowerCase().includes(query.toLowerCase())
      const matchesQuality = qualityFilter === 'ALL' || m.buildQuality === qualityFilter
      return matchesQ && matchesQuality
    })
  }, [machines, query, qualityFilter])

  const simStatus = classifyMachineStatus(simProb)
  const simAction = suggestDemoMaintenanceAction({
    probabilityPercent: simProb,
    torqueNm: simTorque,
    toolWearMin: simWear,
    tempDifferenceC: engineered.tempDifferenceC,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
          Machine Telemetry Monitoring
        </h1>
        <p className="text-xs text-[#94A3B8]">
          Inspect sensor telemetry across all milling units or test conditions in the interactive simulator.
        </p>
      </div>

      {/* Machine Telemetry Table */}
      {!isLoaded ? (
        <EmptyDatasetNotice title="No CSV Loaded for Fleet Monitoring" />
      ) : (
        <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle>Monitored Milling Fleet</CardTitle>
            <CardDescription>Click any machine to inspect sensor history & engineered features</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by ID or name..."
              className="h-8 rounded border border-[#263449] bg-[#0B1120] px-2.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#22D3EE] focus:outline-none"
            />
            <select
              value={qualityFilter}
              onChange={(e) => setQualityFilter(e.target.value as 'ALL' | BuildQuality)}
              aria-label="Filter by build quality"
              className="h-8 rounded border border-[#263449] bg-[#0B1120] px-2 text-xs text-[#F8FAFC]"
            >
              <option value="ALL">All Quality Tiers</option>
              <option value="L">Quality L (Low)</option>
              <option value="M">Quality M (Medium)</option>
              <option value="H">Quality H (High)</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#263449] text-[#94A3B8]">
                  <th className="py-2 pr-4 font-medium">Machine ID</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Temperature</th>
                  <th className="py-2 pr-4 font-medium">Speed</th>
                  <th className="py-2 pr-4 font-medium">Torque</th>
                  <th className="py-2 pr-4 font-medium">Tool Wear</th>
                  <th className="py-2 pr-4 font-medium">Build Quality</th>
                  <th className="py-2 pr-4 font-medium">Failure Prob.</th>
                  <th className="py-2 text-right font-medium">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263449]/60">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-[#1E293B]/40">
                    <td className="py-2.5 pr-4">
                      <div className="font-mono font-semibold text-[#F8FAFC]">{m.id}</div>
                      <div className="text-[11px] text-[#94A3B8]">{m.name}</div>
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
                    <td className="py-2.5 pr-4 font-mono">{m.temperatureC} °C</td>
                    <td className="py-2.5 pr-4 font-mono">{m.rotationalSpeedRpm} RPM</td>
                    <td className="py-2.5 pr-4 font-mono">{m.torqueNm} Nm</td>
                    <td className="py-2.5 pr-4 font-mono">{m.toolWearMin} min</td>
                    <td className="py-2.5 pr-4">
                      <Badge variant="muted">Tier {m.buildQuality}</Badge>
                    </td>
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
                    <td className="py-2.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/machines/${m.id}`)}
                      >
                        Inspect
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      )}

      {/* Interactive Sensor Simulator */}
      <Card>
        <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#22D3EE]" />
            <div>
              <CardTitle>Interactive Sensor Simulator</CardTitle>
              <CardDescription>
                Modify sensor inputs to inspect physics-aware engineered features and risk response
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {simIsDemo && (
              <Badge variant="warning">DEMO CALCULATION (Backend Offline)</Badge>
            )}
            <Button variant="outline" size="sm" onClick={handleResetSensors}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Sensors
            </Button>
            <Button size="sm" onClick={handleRunSimulation} disabled={simLoading}>
              <Play className="h-3.5 w-3.5" />
              {simLoading ? 'Running...' : 'Run Prediction'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Sliders & Numeric Controls */}
            <div className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded border border-[#263449] bg-[#111827] p-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-[#94A3B8]">Temperature (°C)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={20}
                      max={50}
                      value={simTempC}
                      onChange={(e) => setSimTempC(Number(e.target.value))}
                      className="w-16 rounded border border-[#263449] bg-[#0B1120] px-1.5 py-0.5 text-right font-mono text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={45}
                    step={0.1}
                    value={simTempC}
                    onChange={(e) => setSimTempC(Number(e.target.value))}
                    className="w-full accent-[#22D3EE]"
                  />
                </div>

                <div className="rounded border border-[#263449] bg-[#111827] p-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-[#94A3B8]">Rotational Speed (RPM)</span>
                    <input
                      type="number"
                      step={10}
                      min={1100}
                      max={2900}
                      value={simRpm}
                      onChange={(e) => setSimRpm(Number(e.target.value))}
                      className="w-16 rounded border border-[#263449] bg-[#0B1120] px-1.5 py-0.5 text-right font-mono text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <input
                    type="range"
                    min={1150}
                    max={2850}
                    step={10}
                    value={simRpm}
                    onChange={(e) => setSimRpm(Number(e.target.value))}
                    className="w-full accent-[#22D3EE]"
                  />
                </div>

                <div className="rounded border border-[#263449] bg-[#111827] p-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-[#94A3B8]">Torque (Nm)</span>
                    <input
                      type="number"
                      step={0.5}
                      min={4}
                      max={80}
                      value={simTorque}
                      onChange={(e) => setSimTorque(Number(e.target.value))}
                      className="w-16 rounded border border-[#263449] bg-[#0B1120] px-1.5 py-0.5 text-right font-mono text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={77}
                    step={0.5}
                    value={simTorque}
                    onChange={(e) => setSimTorque(Number(e.target.value))}
                    className="w-full accent-[#22D3EE]"
                  />
                </div>

                <div className="rounded border border-[#263449] bg-[#111827] p-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-[#94A3B8]">Tool Wear (min)</span>
                    <input
                      type="number"
                      step={1}
                      min={0}
                      max={255}
                      value={simWear}
                      onChange={(e) => setSimWear(Number(e.target.value))}
                      className="w-16 rounded border border-[#263449] bg-[#0B1120] px-1.5 py-0.5 text-right font-mono text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={253}
                    step={1}
                    value={simWear}
                    onChange={(e) => setSimWear(Number(e.target.value))}
                    className="w-full accent-[#22D3EE]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded border border-[#263449] bg-[#111827] px-3 py-2.5 text-xs">
                <span className="text-[#94A3B8]">Build Quality Tier</span>
                <div className="flex items-center gap-2">
                  {(['L', 'M', 'H'] as BuildQuality[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setSimQuality(tier)}
                      className={`rounded border px-3 py-1 font-mono text-xs cursor-pointer ${
                        simQuality === tier
                          ? 'border-[#22D3EE] bg-[#22D3EE]/15 text-[#22D3EE]'
                          : 'border-[#263449] bg-[#0B1120] text-[#94A3B8]'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Simulated State & Engineered Physics Output */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-lg border border-[#263449] bg-[#111827] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#94A3B8]">
                    Simulated Machine State
                  </span>
                  <Badge
                    variant={
                      simStatus === 'Critical'
                        ? 'critical'
                        : simStatus === 'Warning'
                        ? 'warning'
                        : 'healthy'
                    }
                  >
                    {simStatus}
                  </Badge>
                </div>
                <div className="mt-2 font-mono text-3xl font-bold text-[#F8FAFC]">{simProb}%</div>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Suggested Action:{' '}
                  <span className="font-semibold text-[#22D3EE]">{simAction}</span>
                </p>
                <p className="mt-2 text-[11px] text-[#64748B]">
                  {simIsDemo
                    ? 'Note: Computed using local demonstration physics heuristic (not an actual Random Forest backend inference).'
                    : 'Prediction returned by Random Forest ML backend.'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded border border-[#263449] bg-[#111827] p-2.5">
                  <div className="text-[10px] text-[#94A3B8]">ΔT (Temp Diff)</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#F8FAFC]">
                    {engineered.tempDifferenceC} °C
                  </div>
                </div>
                <div className="rounded border border-[#263449] bg-[#111827] p-2.5">
                  <div className="text-[10px] text-[#94A3B8]">Mech. Power</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#F8FAFC]">
                    {engineered.mechanicalPowerW} W
                  </div>
                </div>
                <div className="rounded border border-[#263449] bg-[#111827] p-2.5">
                  <div className="text-[10px] text-[#94A3B8]">Strain Index</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#F8FAFC]">
                    {engineered.strainIndex}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
