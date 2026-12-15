import * as React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pause, Play } from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  classifyMachineStatus,
  computeDemoFailureProbability,
  computeEngineeredFeatures,
} from '@/lib/physics'
import { useDataset } from '@/context/DatasetContext'
import type { MachineRecord } from '@/types/maintenance'

export function MachineDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { machines, isLoading: loading } = useDataset()
  const [machine, setMachine] = React.useState<MachineRecord | null>(null)
  const [simulating, setSimulating] = React.useState(false)

  React.useEffect(() => {
    if (!id) return
    setMachine(machines.find((m) => m.id === id) ?? null)
  }, [id, machines])

  // Simulated periodic telemetry updates (clearly labeled DEMO DATA)
  React.useEffect(() => {
    if (!simulating) return
    const timer = window.setInterval(() => {
      setMachine((prev) => {
        if (!prev) return prev
        const nextTemp = Number((prev.temperatureC + (Math.random() - 0.48) * 0.4).toFixed(1))
        const nextRpm = Math.max(1150, Math.min(2800, Math.round(prev.rotationalSpeedRpm + (Math.random() - 0.5) * 24)))
        const nextTorque = Number(Math.max(15, Math.min(76, prev.torqueNm + (Math.random() - 0.48) * 1.4)).toFixed(1))
        const nextWear = Math.min(253, prev.toolWearMin + 1)
        const nextProb = computeDemoFailureProbability({
          temperatureC: nextTemp,
          airTemperatureC: prev.airTemperatureC,
          rotationalSpeedRpm: nextRpm,
          torqueNm: nextTorque,
          toolWearMin: nextWear,
          buildQuality: prev.buildQuality,
        })
        const nextHistory = [
          ...prev.history.slice(1),
          {
            timestamp: new Date().toISOString().slice(11, 16),
            temperatureC: nextTemp,
            rotationalSpeedRpm: nextRpm,
            torqueNm: nextTorque,
            toolWearMin: nextWear,
            failureProbability: nextProb,
          },
        ]
        return {
          ...prev,
          temperatureC: nextTemp,
          rotationalSpeedRpm: nextRpm,
          torqueNm: nextTorque,
          toolWearMin: nextWear,
          failureProbability: nextProb,
          status: classifyMachineStatus(nextProb),
          history: nextHistory,
        }
      })
    }, 2500)
    return () => window.clearInterval(timer)
  }, [simulating])

  if (loading) {
    return <div className="p-6 text-xs text-[#94A3B8]">Loading machine profile...</div>
  }

  if (!machine) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-sm text-[#F8FAFC]">Machine "{id}" not found.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate('/machines')}>
            Back to Machine Monitoring
          </Button>
        </CardContent>
      </Card>
    )
  }

  const engineered = computeEngineeredFeatures(
    machine.temperatureC,
    machine.airTemperatureC,
    machine.rotationalSpeedRpm,
    machine.torqueNm,
    machine.toolWearMin
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => navigate('/machines')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-xl font-bold text-[#F8FAFC]">{machine.id}</h1>
              <Badge
                variant={
                  machine.status === 'Critical'
                    ? 'critical'
                    : machine.status === 'Warning'
                    ? 'warning'
                    : 'healthy'
                }
              >
                {machine.status} ({machine.failureProbability}%)
              </Badge>
            </div>
            <p className="text-xs text-[#94A3B8]">
              {machine.name} • Product ID: {machine.productId} • Build Quality Tier {machine.buildQuality}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="warning">DEMO DATA</Badge>
          <Button
            variant={simulating ? 'destructive' : 'default'}
            size="sm"
            onClick={() => setSimulating((s) => !s)}
          >
            {simulating ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Stop Simulation
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Start Telemetry Simulation
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Raw Sensor Metrics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] text-[#94A3B8]">Temperature</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#F8FAFC]">
              {machine.temperatureC} °C
            </div>
            <div className="mt-1 text-[10px] text-[#64748B]">
              Ambient ref: {machine.airTemperatureC} °C
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] text-[#94A3B8]">Rotational Speed</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#F8FAFC]">
              {machine.rotationalSpeedRpm} RPM
            </div>
            <div className="mt-1 text-[10px] text-[#64748B]">Spindle velocity</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] text-[#94A3B8]">Torque</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#F8FAFC]">
              {machine.torqueNm} Nm
            </div>
            <div className="mt-1 text-[10px] text-[#64748B]">Cutting resistance</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] text-[#94A3B8]">Tool Wear</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#F8FAFC]">
              {machine.toolWearMin} min
            </div>
            <div className="mt-1 text-[10px] text-[#64748B]">Cumulative usage</div>
          </CardContent>
        </Card>
        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-4">
            <div className="text-[11px] text-[#94A3B8]">Build Quality</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#22D3EE]">
              Tier {machine.buildQuality}
            </div>
            <div className="mt-1 text-[10px] text-[#64748B]">
              {machine.buildQuality === 'L'
                ? 'Low grade'
                : machine.buildQuality === 'M'
                ? 'Medium grade'
                : 'High grade'}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Physics-Aware Engineered Features */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Temperature Difference (ΔT)</CardTitle>
            <CardDescription>ΔT = Current Temperature − Reference Temperature</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold text-[#22D3EE]">
              {engineered.tempDifferenceC} °C
            </div>
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              Elevated ΔT indicates thermal dissipation lag or coolant degradation.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mechanical Power (P)</CardTitle>
            <CardDescription>P = Torque × Angular Velocity (rad/s)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold text-[#3B82F6]">
              {engineered.mechanicalPowerW} W
            </div>
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              Converted from {machine.rotationalSpeedRpm} RPM to rad/s before multiplication.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Strain Index</CardTitle>
            <CardDescription>Strain Index = Torque × Tool Wear</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold text-[#F59E0B]">
              {engineered.strainIndex} Nm·min
            </div>
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              Engineered fatigue indicator only—not a standard physical strain measurement.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Historical Telemetry Line Charts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Torque & Tool Wear History</CardTitle>
            <CardDescription>Recent 12-interval telemetry trajectory</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={machine.history}>
                  <CartesianGrid stroke="#263449" strokeDasharray="3 3" />
                  <XAxis dataKey="timestamp" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#263449',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Line type="monotone" dataKey="torqueNm" name="Torque (Nm)" stroke="#F59E0B" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="toolWearMin" name="Tool Wear (min)" stroke="#EF4444" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Temperature & Failure Risk History</CardTitle>
            <CardDescription>Thermal trend vs. predicted failure probability</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={machine.history}>
                  <CartesianGrid stroke="#263449" strokeDasharray="3 3" />
                  <XAxis dataKey="timestamp" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#263449',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Line type="monotone" dataKey="temperatureC" name="Temperature (°C)" stroke="#22D3EE" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="failureProbability" name="Failure Risk (%)" stroke="#3B82F6" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
