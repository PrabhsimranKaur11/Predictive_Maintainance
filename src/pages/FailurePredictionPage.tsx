import * as React from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyDatasetNotice } from '@/components/ui/empty-dataset-notice'
import { useDataset } from '@/context/DatasetContext'
import { computeEngineeredFeatures } from '@/lib/physics'

export function FailurePredictionPage() {
  const { machines, featureImportance, modelStatus, isLoaded } = useDataset()
  const [selectedId, setSelectedId] = React.useState<string>('')

  React.useEffect(() => {
    if (machines.length > 0 && !machines.some((m) => m.id === selectedId)) {
      setSelectedId(machines[0].id)
    }
  }, [machines, selectedId])

  const selectedMachine = machines.find((m) => m.id === selectedId) ?? machines[0]
  const engineered = selectedMachine
    ? computeEngineeredFeatures(
        selectedMachine.temperatureC,
        selectedMachine.airTemperatureC,
        selectedMachine.rotationalSpeedRpm,
        selectedMachine.torqueNm,
        selectedMachine.toolWearMin
      )
    : null

  const contributingFactors = React.useMemo(() => {
    if (!selectedMachine || !engineered) return []
    const factors: string[] = []
    if (selectedMachine.toolWearMin >= 180) factors.push('Excessive tool wear (≥ 180 min)')
    if (selectedMachine.torqueNm >= 52) factors.push('High cutting torque (≥ 52 Nm)')
    if (engineered.tempDifferenceC >= 11) factors.push('Abnormal thermal differential (ΔT ≥ 11 °C)')
    if (selectedMachine.rotationalSpeedRpm <= 1350) factors.push('Reduced spindle rotational speed (≤ 1,350 RPM)')
    if (engineered.mechanicalPowerW >= 8000) factors.push('Elevated mechanical power load')
    if (factors.length === 0) factors.push('All monitored telemetry within nominal operating bounds')
    return factors
  }, [selectedMachine, engineered])

  if (!isLoaded) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            AI Failure Prediction Engine
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Supervised Random Forest Classifier modeling nonlinear multivariate sensor interactions.
          </p>
        </div>
        <EmptyDatasetNotice title="Upload a CSV to Inspect Failure Predictions" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
          AI Failure Prediction Engine
        </h1>
        <p className="text-xs text-[#94A3B8]">
          Supervised Random Forest Classifier modeling nonlinear multivariate sensor interactions.
        </p>
      </div>

      {/* Model Status & Performance Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Random Forest Classifier</CardTitle>
              <Badge variant="warning">{modelStatus?.status ?? 'Demo Mode'}</Badge>
            </div>
            <CardDescription>
              Imbalance handling: <code className="text-[#22D3EE]">{modelStatus?.classImbalanceStrategy}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded border border-[#263449] bg-[#111827] p-2.5">
                <div className="text-[11px] text-[#94A3B8]">Last Prediction</div>
                <div className="mt-1 font-mono font-medium text-[#F8FAFC]">
                  {modelStatus?.lastPredictionTimestamp ?? '—'}
                </div>
              </div>
              <div className="rounded border border-[#263449] bg-[#111827] p-2.5">
                <div className="text-[11px] text-[#94A3B8]">Total Predictions</div>
                <div className="mt-1 font-mono font-medium text-[#F8FAFC]">
                  {modelStatus?.totalPredictions.toLocaleString() ?? '0'}
                </div>
              </div>
            </div>

            <div className="rounded border border-[#263449] bg-[#111827] p-3">
              <div className="mb-2 text-[11px] font-semibold text-[#94A3B8]">
                Backend Model Evaluation Metrics
              </div>
              <div className="grid grid-cols-2 gap-y-1.5 text-[11px]">
                <span className="text-[#94A3B8]">Accuracy:</span>
                <span className="font-mono text-[#F8FAFC]">
                  {modelStatus?.metrics.accuracy ?? 'Not yet evaluated'}
                </span>
                <span className="text-[#94A3B8]">Precision / Recall:</span>
                <span className="font-mono text-[#F8FAFC]">
                  {modelStatus?.metrics.precision ?? 'Not yet evaluated'}
                </span>
                <span className="text-[#94A3B8]">F1-Score / ROC-AUC:</span>
                <span className="font-mono text-[#F8FAFC]">
                  {modelStatus?.metrics.f1Score ?? 'Not yet evaluated'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Machine Prediction Panel */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Machine Prediction Panel</CardTitle>
              <CardDescription>Select a unit to inspect risk classification & gauge</CardDescription>
            </div>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Select machine for prediction inspection"
              className="h-8 rounded border border-[#263449] bg-[#0B1120] px-2.5 text-xs text-[#F8FAFC]"
            >
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} — {m.name}
                </option>
              ))}
            </select>
          </CardHeader>
          <CardContent>
            {selectedMachine && engineered && (
              <div className="space-y-4">
                {/* Horizontal Probability Gauge */}
                <div className="rounded-md border border-[#263449] bg-[#111827] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold text-[#F8FAFC]">
                      {selectedMachine.id} Failure Probability
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg font-bold text-[#F8FAFC]">
                        {selectedMachine.failureProbability}%
                      </span>
                      <Badge
                        variant={
                          selectedMachine.riskLevel === 'High'
                            ? 'critical'
                            : selectedMachine.riskLevel === 'Medium'
                            ? 'warning'
                            : 'healthy'
                        }
                      >
                        {selectedMachine.riskLevel} Risk
                      </Badge>
                    </div>
                  </div>

                  <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#0B1120]">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${selectedMachine.failureProbability}%`,
                        backgroundColor:
                          selectedMachine.failureProbability >= 70
                            ? '#EF4444'
                            : selectedMachine.failureProbability >= 30
                            ? '#F59E0B'
                            : '#10B981',
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[10px] text-[#64748B]">
                    <span>Low: 0–30%</span>
                    <span>Medium: 30–70%</span>
                    <span>High: 70–100%</span>
                  </div>
                </div>

                {/* Measurements + Engineered Features */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded border border-[#263449] bg-[#111827] p-2.5 text-xs">
                    <div className="text-[10px] text-[#94A3B8]">Torque</div>
                    <div className="mt-0.5 font-mono font-semibold">{selectedMachine.torqueNm} Nm</div>
                  </div>
                  <div className="rounded border border-[#263449] bg-[#111827] p-2.5 text-xs">
                    <div className="text-[10px] text-[#94A3B8]">Tool Wear</div>
                    <div className="mt-0.5 font-mono font-semibold">{selectedMachine.toolWearMin} min</div>
                  </div>
                  <div className="rounded border border-[#263449] bg-[#111827] p-2.5 text-xs">
                    <div className="text-[10px] text-[#94A3B8]">Mech. Power</div>
                    <div className="mt-0.5 font-mono font-semibold">{engineered.mechanicalPowerW} W</div>
                  </div>
                  <div className="rounded border border-[#263449] bg-[#111827] p-2.5 text-xs">
                    <div className="text-[10px] text-[#94A3B8]">Strain Index</div>
                    <div className="mt-0.5 font-mono font-semibold">{engineered.strainIndex}</div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Explainability + Feature Importance */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Why Is This Machine at Risk?</CardTitle>
            <CardDescription>
              Associative risk indicators observed for {selectedMachine?.id} (not causal proof)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {contributingFactors.map((factor) => (
              <div
                key={factor}
                className="flex items-center gap-2.5 rounded border border-[#263449] bg-[#111827] px-3 py-2 text-xs text-[#F8FAFC]"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#22D3EE]" />
                <span>{factor}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Feature Importance (Demo Reference)</CardTitle>
            <CardDescription>
              Relative Gini importance across sensor & physics-engineered features
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={featureImportance}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 30, bottom: 4 }}
                >
                  <CartesianGrid stroke="#263449" strokeDasharray="3 3" />
                  <XAxis type="number" stroke="#94A3B8" fontSize={11} />
                  <YAxis type="category" dataKey="feature" stroke="#94A3B8" fontSize={11} width={140} />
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
                    formatter={(val) => [`${(Number(val) * 100).toFixed(1)}%`, 'Importance']}
                  />
                  <Bar dataKey="importance" radius={[0, 3, 3, 0]}>
                    {featureImportance.map((entry, idx) => (
                      <Cell key={entry.feature} fill={idx < 3 ? '#22D3EE' : '#3B82F6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
