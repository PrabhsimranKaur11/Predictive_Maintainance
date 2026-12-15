import * as React from 'react'
import { CheckCircle2, ClipboardList, Wrench } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyDatasetNotice } from '@/components/ui/empty-dataset-notice'
import { useDataset } from '@/context/DatasetContext'
import type { MaintenanceRecommendation } from '@/types/maintenance'

export function MaintenanceRecommendationsPage() {
  const { recommendations: items, setRecommendations: setItems, qLearning, isLoaded } = useDataset()
  const [selectedPlan, setSelectedPlan] = React.useState<MaintenanceRecommendation | null>(null)

  const updateStatus = (id: string, nextStatus: MaintenanceRecommendation['status']) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)))
  }

  if (!isLoaded) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Intelligent Maintenance Advisor
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Prescriptive maintenance actions and Q-Learning tool replacement optimization.
          </p>
        </div>
        <EmptyDatasetNotice title="Upload a CSV to Generate Maintenance Recommendations" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
          Intelligent Maintenance Advisor
        </h1>
        <p className="text-xs text-[#94A3B8]">
          Prescriptive maintenance actions and Q-Learning tool replacement optimization.
        </p>
      </div>

      {/* Recommendation Cards */}
      {items.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-xs text-[#CBD5E1]">
            All uploaded units are operating within nominal bounds — no urgent maintenance interventions triggered.
          </CardContent>
        </Card>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {items.map((rec) => (
          <Card key={rec.id}>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-[#22D3EE]" />
                  <CardTitle>{rec.recommendedAction}</CardTitle>
                </div>
                <CardDescription>
                  Unit <span className="font-mono text-[#F8FAFC]">{rec.machineId}</span> • {rec.detectedCondition}
                </CardDescription>
              </div>
              <Badge
                variant={
                  rec.priority === 'Immediate'
                    ? 'critical'
                    : rec.priority === 'High'
                    ? 'warning'
                    : 'cyan'
                }
              >
                {rec.priority}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-[#94A3B8]">{rec.reason}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#263449] pt-3">
                <div className="flex items-center gap-2">
                  <Badge variant={rec.status === 'Resolved' ? 'healthy' : 'muted'}>
                    {rec.status}
                  </Badge>
                  {rec.estimatedDowntimeMin && (
                    <span className="text-[11px] text-[#94A3B8]">
                      Est. downtime: {rec.estimatedDowntimeMin} min
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSelectedPlan(rec)}>
                    <ClipboardList className="h-3.5 w-3.5" />
                    View Maintenance Plan
                  </Button>
                  {rec.status !== 'Resolved' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateStatus(rec.id, 'Resolved')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Resolved
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        </section>
      )}

      {/* Selected Maintenance Plan Drawer/Card */}
      {selectedPlan && (
        <Card className="border-[#22D3EE]/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                Maintenance Action Plan — {selectedPlan.machineId} ({selectedPlan.recommendedAction})
              </CardTitle>
              <CardDescription>Step-by-step operator checklist</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedPlan(null)}>
              Close
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
            <div className="rounded border border-[#263449] bg-[#111827] p-3">
              <div className="font-semibold text-[#22D3EE]">1. Pre-Intervention Check</div>
              <p className="mt-1 text-[#94A3B8]">
                Pause spindle cycle and verify {selectedPlan.detectedCondition}.
              </p>
            </div>
            <div className="rounded border border-[#263449] bg-[#111827] p-3">
              <div className="font-semibold text-[#22D3EE]">2. Execute {selectedPlan.recommendedAction}</div>
              <p className="mt-1 text-[#94A3B8]">
                Perform physical inspection/replacement and log tool wear counter reset.
              </p>
            </div>
            <div className="rounded border border-[#263449] bg-[#111827] p-3">
              <div className="font-semibold text-[#22D3EE]">3. Post-Service Verification</div>
              <p className="mt-1 text-[#94A3B8]">
                Run 5-minute baseline cut and confirm torque & ΔT return to nominal range.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Q-Learning Maintenance Optimization */}
      {qLearning && (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Q-Learning Maintenance Policy Optimization</CardTitle>
              <CardDescription>
                Experimental reinforcement learning policy balancing replacement cost vs. breakdown penalty
              </CardDescription>
            </div>
            <Badge variant="muted">Experimental Policy Insight</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="text-[#94A3B8]">Target Machine</div>
                <div className="mt-1 font-mono text-base font-bold text-[#F8FAFC]">
                  {qLearning.machineId}
                </div>
              </div>
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="text-[#94A3B8]">Current Tool Wear</div>
                <div className="mt-1 font-mono text-base font-bold text-[#EF4444]">
                  {qLearning.currentToolWearMin} min
                </div>
              </div>
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="text-[#94A3B8]">Policy Threshold (Dataset Insight)</div>
                <div className="mt-1 font-mono text-base font-bold text-[#22D3EE]">
                  {qLearning.experimentalThresholdMin} min
                </div>
              </div>
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="text-[#94A3B8]">Q-Learning Decision</div>
                <div className="mt-1 text-xs font-semibold text-[#10B981]">
                  {qLearning.recommendedDecision}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="font-semibold text-[#F59E0B]">Replacing Too Early (Fixed 150 min)</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#F8FAFC]">
                  ${qLearning.downtimeComparison.earlyReplacementCostUsd.toLocaleString()}
                </div>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Unnecessary tool swaps waste remaining usable blade life.
                </p>
              </div>

              <div className="rounded border border-[#10B981]/40 bg-[#111827] p-3 text-xs">
                <div className="font-semibold text-[#10B981]">
                  Optimal Q-Learning Policy (~{qLearning.experimentalThresholdMin} min)
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-[#10B981]">
                  ${qLearning.downtimeComparison.optimalPolicyCostUsd.toLocaleString()}
                </div>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Experimental dataset insight—not a universal rule across all tool alloys.
                </p>
              </div>

              <div className="rounded border border-[#EF4444]/40 bg-[#111827] p-3 text-xs">
                <div className="font-semibold text-[#EF4444]">Excessive Wear (Run-to-Failure)</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#EF4444]">
                  ${qLearning.downtimeComparison.excessiveWearCostUsd.toLocaleString()}
                </div>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Unplanned breakdowns trigger severe repair and downtime penalties.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
