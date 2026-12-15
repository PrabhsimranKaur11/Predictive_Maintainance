import * as React from 'react'
import {
  fetchAnalytics,
  fetchAssociationRules,
  fetchMachines,
  fetchRecommendations,
} from '@/services/api'
import type {
  AssociationRuleItem,
  ClusterSummary,
  FeatureImportanceItem,
  MachineAlert,
  MachineRecord,
  MaintenanceRecommendation,
  ModelStatusInfo,
  OperatingActivityPoint,
  QLearningInsight,
  UploadAnalysisResult,
} from '@/types/maintenance'

interface DatasetContextValue {
  machines: MachineRecord[]
  operatingActivity: OperatingActivityPoint[]
  alerts: MachineAlert[]
  clusters: ClusterSummary[]
  associationRules: AssociationRuleItem[]
  recommendations: MaintenanceRecommendation[]
  qLearning: QLearningInsight | null
  featureImportance: FeatureImportanceItem[]
  modelStatus: ModelStatusInfo | null
  datasetLabel: string | null
  isLoaded: boolean
  isLiveBackend: boolean
  isLoading: boolean
  setMachines: React.Dispatch<React.SetStateAction<MachineRecord[]>>
  setRecommendations: React.Dispatch<React.SetStateAction<MaintenanceRecommendation[]>>
  applyUploadResult: (fileName: string, result: UploadAnalysisResult) => void
  refreshFromBackend: () => Promise<void>
}

const DatasetContext = React.createContext<DatasetContextValue | null>(null)

function deriveRulesFromMachines(machines: MachineRecord[]): AssociationRuleItem[] {
  const n = Math.max(1, machines.length)
  const highRisk = (m: MachineRecord) => m.failureProbability >= 50
  const baseFailRate = machines.filter(highRisk).length / n || 0.034

  const ruleSpecs: { id: string; antecedent: string; consequent: string; pred: (m: MachineRecord) => boolean }[] = [
    {
      id: 'RULE-1',
      antecedent: 'High Torque (≥ 52 Nm) + High Tool Wear (≥ 180 min)',
      consequent: 'Elevated Failure Risk',
      pred: (m) => m.torqueNm >= 52 && m.toolWearMin >= 180,
    },
    {
      id: 'RULE-2',
      antecedent: 'High ΔT (≥ 11 °C) + Low Speed (≤ 1,350 RPM)',
      consequent: 'Potential Cooling or Load Issue',
      pred: (m) => m.temperatureC - m.airTemperatureC >= 11 && m.rotationalSpeedRpm <= 1350,
    },
    {
      id: 'RULE-3',
      antecedent: 'Build Quality L + High Strain (Torque × Wear ≥ 9,500)',
      consequent: 'Accelerated Tool Degradation',
      pred: (m) => m.buildQuality === 'L' && m.torqueNm * m.toolWearMin >= 9500,
    },
  ]

  return ruleSpecs.map((spec) => {
    const matching = machines.filter(spec.pred)
    const both = matching.filter(highRisk)
    const support = Number((both.length / n).toFixed(3))
    const confidence = matching.length > 0 ? Number((both.length / matching.length).toFixed(3)) : 0
    const lift = baseFailRate > 0 ? Number((confidence / baseFailRate).toFixed(2)) : 0
    return {
      id: spec.id,
      antecedent: spec.antecedent,
      consequent: spec.consequent,
      support,
      confidence,
      lift,
      isDemoData: false,
    }
  })
}

function deriveFeatureImportance(machines: MachineRecord[]): FeatureImportanceItem[] {
  const n = Math.max(1, machines.length)
  const probs = machines.map((m) => m.failureProbability)
  const meanP = probs.reduce((a, b) => a + b, 0) / n

  const corrMag = (vals: number[]) => {
    const meanV = vals.reduce((a, b) => a + b, 0) / n
    let num = 0
    let denV = 0
    let denP = 0
    for (let i = 0; i < n; i++) {
      const dv = vals[i] - meanV
      const dp = probs[i] - meanP
      num += dv * dp
      denV += dv * dv
      denP += dp * dp
    }
    const denom = Math.sqrt(denV * denP)
    return denom > 0 ? Math.abs(num / denom) : 0.05
  }

  const raw = [
    {
      feature: 'Rotational Speed [rpm]',
      score: corrMag(machines.map((m) => m.rotationalSpeedRpm)),
      description: 'Spindle deceleration under heavy cutting load.',
    },
    {
      feature: 'Torque [Nm]',
      score: corrMag(machines.map((m) => m.torqueNm)),
      description: 'Direct cutting resistance exerted on the milling cutter.',
    },
    {
      feature: 'Mechanical Power [W]',
      score: corrMag(machines.map((m) => m.torqueNm * ((m.rotationalSpeedRpm * 2 * Math.PI) / 60))),
      description: 'Engineered product of torque and angular velocity.',
    },
    {
      feature: 'Tool Wear [min]',
      score: corrMag(machines.map((m) => m.toolWearMin)),
      description: 'Cumulative blade wear; risk rises sharply past 180 min.',
    },
    {
      feature: 'Strain Index [Nm·min]',
      score: corrMag(machines.map((m) => m.torqueNm * m.toolWearMin)),
      description: 'Engineered indicator capturing joint torque and wear fatigue.',
    },
    {
      feature: 'Temp Difference ΔT [°C]',
      score: corrMag(machines.map((m) => m.temperatureC - m.airTemperatureC)),
      description: 'Thermal gradient between process and ambient air.',
    },
    {
      feature: 'Build Quality [L/M/H]',
      score: corrMag(machines.map((m) => (m.buildQuality === 'L' ? 0 : m.buildQuality === 'M' ? 1 : 2))),
      description: 'Ordinal material quality tier.',
    },
  ]

  const total = raw.reduce((a, b) => a + b.score, 0) || 1
  return raw
    .map((item) => ({
      feature: item.feature,
      importance: Number((item.score / total).toFixed(3)),
      description: item.description,
    }))
    .sort((a, b) => b.importance - a.importance)
}

function deriveFromMachines(machines: MachineRecord[]): {
  alerts: MachineAlert[]
  clusters: ClusterSummary[]
  operatingActivity: OperatingActivityPoint[]
  recommendations: MaintenanceRecommendation[]
  rules: AssociationRuleItem[]
  qLearning: QLearningInsight | null
  featureImportance: FeatureImportanceItem[]
} {
  const alerts: MachineAlert[] = machines
    .filter((m) => m.failureProbability >= 30)
    .slice(0, 6)
    .map((m, idx) => ({
      id: `ALT-${idx + 1}`,
      machineId: m.id,
      issue: `Torque ${m.torqueNm} Nm, Tool Wear ${m.toolWearMin} min (${m.failureProbability}% risk)`,
      severity: m.failureProbability >= 70 ? 'Critical' : 'Warning',
      timestamp: m.lastUpdated,
      recommendedAction: m.recommendedAction,
    }))

  const clusters: ClusterSummary[] = []
  const defs: [MachineRecord['cluster'], string][] = [
    ['Normal Operation', '#10B981'],
    ['High Load', '#F59E0B'],
    ['High Wear', '#EF4444'],
  ]
  for (const [regime, color] of defs) {
    const sub = machines.filter((m) => m.cluster === regime)
    if (sub.length > 0) {
      clusters.push({
        regime,
        machineCount: sub.length,
        avgTemperatureC: Number(
          (sub.reduce((a, b) => a + b.temperatureC, 0) / sub.length).toFixed(1)
        ),
        avgSpeedRpm: Math.round(
          sub.reduce((a, b) => a + b.rotationalSpeedRpm, 0) / sub.length
        ),
        avgTorqueNm: Number(
          (sub.reduce((a, b) => a + b.torqueNm, 0) / sub.length).toFixed(1)
        ),
        avgToolWearMin: Math.round(
          sub.reduce((a, b) => a + b.toolWearMin, 0) / sub.length
        ),
        failureRatePercent: Number(
          (sub.reduce((a, b) => a + b.failureProbability, 0) / sub.length).toFixed(1)
        ),
        color,
      })
    }
  }

  const buckets = 8
  const chunkSize = Math.max(1, Math.ceil(machines.length / buckets))
  const operatingActivity: OperatingActivityPoint[] = []
  for (let i = 0; i < buckets; i++) {
    const slice = machines.slice(i * chunkSize, (i + 1) * chunkSize)
    if (slice.length === 0) break
    operatingActivity.push({
      date: `Batch ${i + 1}`,
      normalActivity: slice.filter((m) => m.failureProbability < 50).length,
      highRiskActivity: slice.filter((m) => m.failureProbability >= 50).length,
    })
  }

  const recommendations: MaintenanceRecommendation[] = machines
    .filter((m) => m.recommendedAction !== 'Continue Operation')
    .slice(0, 8)
    .map((m, idx) => ({
      id: `REC-${idx + 1}`,
      machineId: m.id,
      riskLevel: m.riskLevel,
      detectedCondition: `Wear ${m.toolWearMin} min • Torque ${m.torqueNm} Nm • Temp ${m.temperatureC} °C`,
      reason:
        m.toolWearMin >= 180
          ? 'Tool wear exceeded 180-minute experimental threshold with elevated breakdown risk.'
          : m.torqueNm >= 52
          ? 'Elevated cutting torque indicates spindle overload or dull cutting edge.'
          : 'Elevated thermal differential detected across milling cycle.',
      recommendedAction: m.recommendedAction as Exclude<typeof m.recommendedAction, 'Continue Operation'>,
      priority: m.failureProbability >= 70 ? 'Immediate' : 'High',
      estimatedDowntimeMin: m.recommendedAction === 'Replace Tool' ? 15 : 10,
      status: 'Pending',
    }))

  const top = machines[0]
  const highWearCount = machines.filter((m) => m.toolWearMin >= 180).length
  const earlyWearCount = machines.filter((m) => m.toolWearMin >= 150).length
  const criticalCount = machines.filter((m) => m.failureProbability >= 70).length
  const qLearning: QLearningInsight | null = top
    ? {
        machineId: top.id,
        currentToolWearMin: top.toolWearMin,
        currentFailureRiskPercent: top.failureProbability,
        experimentalThresholdMin: 180,
        recommendedDecision:
          top.toolWearMin >= 180
            ? 'Replace Cutting Tool (Action 1)'
            : 'Continue Operation (Action 0)',
        downtimeComparison: {
          earlyReplacementCostUsd: Math.max(15, earlyWearCount * 15),
          optimalPolicyCostUsd: Math.max(15, highWearCount * 15),
          excessiveWearCostUsd: Math.max(100, criticalCount * 100),
        },
        isDemoPolicy: false,
      }
    : null

  return {
    alerts,
    clusters,
    operatingActivity,
    recommendations,
    rules: deriveRulesFromMachines(machines),
    qLearning,
    featureImportance: deriveFeatureImportance(machines),
  }
}

export function DatasetProvider({ children }: { children: React.ReactNode }) {
  const [machines, setMachines] = React.useState<MachineRecord[]>([])
  const [operatingActivity, setOperatingActivity] = React.useState<OperatingActivityPoint[]>([])
  const [alerts, setAlerts] = React.useState<MachineAlert[]>([])
  const [clusters, setClusters] = React.useState<ClusterSummary[]>([])
  const [associationRules, setAssociationRules] = React.useState<AssociationRuleItem[]>([])
  const [recommendations, setRecommendations] = React.useState<MaintenanceRecommendation[]>([])
  const [qLearning, setQLearning] = React.useState<QLearningInsight | null>(null)
  const [featureImportance, setFeatureImportance] = React.useState<FeatureImportanceItem[]>([])
  const [modelStatus, setModelStatus] = React.useState<ModelStatusInfo | null>(null)
  const [datasetLabel, setDatasetLabel] = React.useState<string | null>(null)
  const [isLiveBackend, setIsLiveBackend] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(true)

  const refreshFromBackend = React.useCallback(async () => {
    setIsLoading(true)
    const [mRes, aRes, rRes, recRes] = await Promise.all([
      fetchMachines(),
      fetchAnalytics(),
      fetchAssociationRules(),
      fetchRecommendations(),
    ])

    const connected = !mRes.isDemo && !aRes.isDemo
    setIsLiveBackend(connected)

    if (connected) {
      const derived = deriveFromMachines(mRes.data)
      setMachines(mRes.data)
      setOperatingActivity(aRes.operatingActivity.length > 0 ? aRes.operatingActivity : derived.operatingActivity)
      setAlerts(aRes.alerts.length > 0 ? aRes.alerts : derived.alerts)
      setClusters(aRes.clusters.length > 0 ? aRes.clusters : derived.clusters)
      setFeatureImportance(aRes.featureImportance.length > 0 ? aRes.featureImportance : derived.featureImportance)
      setModelStatus(aRes.modelStatus)
      setAssociationRules(rRes.data.length > 0 ? rRes.data : derived.rules)
      setRecommendations(recRes.recommendations.length > 0 ? recRes.recommendations : derived.recommendations)
      setQLearning(recRes.qLearning ?? derived.qLearning)
      setDatasetLabel('Colab CSV')
    }
    setIsLoading(false)
  }, [])

  React.useEffect(() => {
    refreshFromBackend()
  }, [refreshFromBackend])

  const applyUploadResult = React.useCallback(
    (fileName: string, result: UploadAnalysisResult) => {
      const derived = deriveFromMachines(result.machines)
      setMachines(result.machines)
      setAlerts(derived.alerts)
      setClusters(derived.clusters)
      setOperatingActivity(derived.operatingActivity)
      setAssociationRules(result.rules.length > 0 ? result.rules : derived.rules)
      setRecommendations(
        result.recommendations.length > 0 ? result.recommendations : derived.recommendations
      )
      setQLearning(derived.qLearning)
      setFeatureImportance(derived.featureImportance)
      setDatasetLabel(fileName)
      setIsLiveBackend(!result.isDemoResult)
      setModelStatus({
        modelName: result.isDemoResult
          ? 'Client CSV Heuristic (Connect Colab Backend for Random Forest)'
          : 'Random Forest Classifier (Colab Pipeline)',
        status: result.isDemoResult ? 'Demo Mode' : 'Connected',
        classImbalanceStrategy: "class_weight='balanced'",
        lastPredictionTimestamp: result.analyzedAt,
        totalPredictions: result.totalRecords,
        metrics: {
          accuracy: null,
          precision: null,
          recall: null,
          f1Score: null,
          rocAuc: null,
        },
      })

      if (!result.isDemoResult) {
        refreshFromBackend()
      }
    },
    [refreshFromBackend]
  )

  return (
    <DatasetContext.Provider
      value={{
        machines,
        operatingActivity,
        alerts,
        clusters,
        associationRules,
        recommendations,
        qLearning,
        featureImportance,
        modelStatus,
        datasetLabel,
        isLoaded: machines.length > 0,
        isLiveBackend,
        isLoading,
        setMachines,
        setRecommendations,
        applyUploadResult,
        refreshFromBackend,
      }}
    >
      {children}
    </DatasetContext.Provider>
  )
}

export function useDataset(): DatasetContextValue {
  const ctx = React.useContext(DatasetContext)
  if (!ctx) {
    throw new Error('useDataset must be used within DatasetProvider')
  }
  return ctx
}
