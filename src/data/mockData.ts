import {
  classifyMachineStatus,
  classifyRiskLevel,
  computeEngineeredFeatures,
  suggestDemoMaintenanceAction,
} from '@/lib/physics'
import type {
  AssociationRuleItem,
  BuildQuality,
  ClusterSummary,
  FeatureImportanceItem,
  MachineAlert,
  MachineRecord,
  MaintenanceRecommendation,
  ModelStatusInfo,
  OperatingActivityPoint,
  OperatingRegime,
  QLearningInsight,
  TelemetryPoint,
} from '@/types/maintenance'

export const IS_DEMO_MODE = true

function buildHistory(
  baseTempC: number,
  baseRpm: number,
  baseTorque: number,
  baseWear: number,
  currentProb: number
): TelemetryPoint[] {
  const points: TelemetryPoint[] = []
  const now = new Date('2026-12-15T23:00:00Z')
  for (let i = 11; i >= 0; i--) {
    const t = new Date(now.getTime() - i * 3600 * 1000)
    const progress = (11 - i) / 11
    const prob = Math.max(3, Math.round(currentProb * (0.45 + 0.55 * progress)))
    points.push({
      timestamp: t.toISOString().slice(11, 16),
      temperatureC: Number((baseTempC - (1 - progress) * 1.4).toFixed(1)),
      rotationalSpeedRpm: Math.round(baseRpm + (1 - progress) * 45),
      torqueNm: Number((baseTorque - (1 - progress) * 4.2).toFixed(1)),
      toolWearMin: Math.max(0, Math.round(baseWear - i * 6)),
      failureProbability: prob,
    })
  }
  return points
}

interface RawSeedMachine {
  id: string
  productId: string
  name: string
  buildQuality: BuildQuality
  temperatureC: number
  airTemperatureC: number
  rotationalSpeedRpm: number
  torqueNm: number
  toolWearMin: number
  failureProbability: number
  previousRank: number
  cluster: OperatingRegime
  isAnomaly: boolean
}

const RAW_SEED_MACHINES: RawSeedMachine[] = [
  {
    id: 'CNC-001',
    productId: 'L47181',
    name: '5-Axis Milling Center A1',
    buildQuality: 'L',
    temperatureC: 39.2,
    airTemperatureC: 27.1,
    rotationalSpeedRpm: 1245,
    torqueNm: 66.4,
    toolWearMin: 221,
    failureProbability: 94,
    previousRank: 2,
    cluster: 'High Wear',
    isAnomaly: true,
  },
  {
    id: 'CNC-004',
    productId: 'L47209',
    name: 'Vertical CNC Mill V4',
    buildQuality: 'L',
    temperatureC: 38.6,
    airTemperatureC: 26.8,
    rotationalSpeedRpm: 1280,
    torqueNm: 61.8,
    toolWearMin: 198,
    failureProbability: 87,
    previousRank: 1,
    cluster: 'High Load',
    isAnomaly: true,
  },
  {
    id: 'CNC-008',
    productId: 'M14892',
    name: 'Precision Spindle S8',
    buildQuality: 'M',
    temperatureC: 37.9,
    airTemperatureC: 26.2,
    rotationalSpeedRpm: 1315,
    torqueNm: 57.5,
    toolWearMin: 184,
    failureProbability: 76,
    previousRank: 4,
    cluster: 'High Wear',
    isAnomaly: true,
  },
  {
    id: 'CNC-002',
    productId: 'M14860',
    name: 'Horizontal Mill H2',
    buildQuality: 'M',
    temperatureC: 36.4,
    airTemperatureC: 26.0,
    rotationalSpeedRpm: 1385,
    torqueNm: 52.4,
    toolWearMin: 158,
    failureProbability: 58,
    previousRank: 3,
    cluster: 'High Load',
    isAnomaly: false,
  },
  {
    id: 'CNC-006',
    productId: 'L47302',
    name: 'Roughing Mill R6',
    buildQuality: 'L',
    temperatureC: 35.1,
    airTemperatureC: 25.4,
    rotationalSpeedRpm: 1440,
    torqueNm: 46.2,
    toolWearMin: 142,
    failureProbability: 34,
    previousRank: 5,
    cluster: 'High Load',
    isAnomaly: false,
  },
  {
    id: 'CNC-003',
    productId: 'H29415',
    name: 'High-Torque Boring B3',
    buildQuality: 'H',
    temperatureC: 33.8,
    airTemperatureC: 25.1,
    rotationalSpeedRpm: 1525,
    torqueNm: 41.0,
    toolWearMin: 96,
    failureProbability: 18,
    previousRank: 6,
    cluster: 'Normal Operation',
    isAnomaly: false,
  },
  {
    id: 'CNC-005',
    productId: 'H29488',
    name: 'Finishing Center F5',
    buildQuality: 'H',
    temperatureC: 32.9,
    airTemperatureC: 24.8,
    rotationalSpeedRpm: 1610,
    torqueNm: 36.5,
    toolWearMin: 64,
    failureProbability: 9,
    previousRank: 7,
    cluster: 'Normal Operation',
    isAnomaly: false,
  },
  {
    id: 'CNC-007',
    productId: 'M14910',
    name: 'CNC Turning Unit T7',
    buildQuality: 'M',
    temperatureC: 33.2,
    airTemperatureC: 25.0,
    rotationalSpeedRpm: 1575,
    torqueNm: 38.4,
    toolWearMin: 78,
    failureProbability: 12,
    previousRank: 8,
    cluster: 'Normal Operation',
    isAnomaly: false,
  },
]

export const DEMO_MACHINES: MachineRecord[] = RAW_SEED_MACHINES.map((m) => {
  const { tempDifferenceC } = computeEngineeredFeatures(
    m.temperatureC,
    m.airTemperatureC,
    m.rotationalSpeedRpm,
    m.torqueNm,
    m.toolWearMin
  )
  return {
    ...m,
    status: classifyMachineStatus(m.failureProbability),
    riskLevel: classifyRiskLevel(m.failureProbability),
    lastUpdated: '2026-12-15 23:45 UTC',
    recommendedAction: suggestDemoMaintenanceAction({
      probabilityPercent: m.failureProbability,
      torqueNm: m.torqueNm,
      toolWearMin: m.toolWearMin,
      tempDifferenceC,
    }),
    history: buildHistory(
      m.temperatureC,
      m.rotationalSpeedRpm,
      m.torqueNm,
      m.toolWearMin,
      m.failureProbability
    ),
  }
})

export const DEMO_OPERATING_ACTIVITY: OperatingActivityPoint[] = [
  { date: '2026-12-06', normalActivity: 158, highRiskActivity: 14 },
  { date: '2026-12-07', normalActivity: 164, highRiskActivity: 18 },
  { date: '2026-12-08', normalActivity: 152, highRiskActivity: 24 },
  { date: '2026-12-09', normalActivity: 171, highRiskActivity: 16 },
  { date: '2026-12-10', normalActivity: 146, highRiskActivity: 31 },
  { date: '2026-12-11', normalActivity: 139, highRiskActivity: 38 },
  { date: '2026-12-12', normalActivity: 144, highRiskActivity: 34 },
  { date: '2026-12-13', normalActivity: 162, highRiskActivity: 22 },
  { date: '2026-12-14', normalActivity: 155, highRiskActivity: 29 },
  { date: '2026-12-15', normalActivity: 148, highRiskActivity: 36 },
]

export const DEMO_ALERTS: MachineAlert[] = [
  {
    id: 'ALT-101',
    machineId: 'CNC-001',
    issue: 'Tool wear exceeded 220 min with elevated torque (66.4 Nm)',
    severity: 'Critical',
    timestamp: '2026-12-15 23:42',
    recommendedAction: 'Replace Tool',
  },
  {
    id: 'ALT-102',
    machineId: 'CNC-004',
    issue: 'Sustained mechanical overload & ΔT > 11.8 °C',
    severity: 'Critical',
    timestamp: '2026-12-15 23:36',
    recommendedAction: 'Replace Tool',
  },
  {
    id: 'ALT-103',
    machineId: 'CNC-008',
    issue: 'High strain index (10,580 Nm·min) detected by DBSCAN',
    severity: 'Critical',
    timestamp: '2026-12-15 23:28',
    recommendedAction: 'Replace Tool',
  },
  {
    id: 'ALT-104',
    machineId: 'CNC-002',
    issue: 'Torque surge (52.4 Nm) at reduced spindle speed (1,385 RPM)',
    severity: 'Warning',
    timestamp: '2026-12-15 23:14',
    recommendedAction: 'Reduce Load',
  },
]

export const DEMO_CLUSTERS: ClusterSummary[] = [
  {
    regime: 'Normal Operation',
    machineCount: 3,
    avgTemperatureC: 33.3,
    avgSpeedRpm: 1570,
    avgTorqueNm: 38.6,
    avgToolWearMin: 79,
    failureRatePercent: 1.2,
    color: '#10B981',
  },
  {
    regime: 'High Load',
    machineCount: 3,
    avgTemperatureC: 36.7,
    avgSpeedRpm: 1368,
    avgTorqueNm: 53.5,
    avgToolWearMin: 166,
    failureRatePercent: 14.8,
    color: '#F59E0B',
  },
  {
    regime: 'High Wear',
    machineCount: 2,
    avgTemperatureC: 38.6,
    avgSpeedRpm: 1280,
    avgTorqueNm: 62.0,
    avgToolWearMin: 203,
    failureRatePercent: 28.4,
    color: '#EF4444',
  },
]

export const DEMO_ASSOCIATION_RULES: AssociationRuleItem[] = [
  {
    id: 'RULE-1',
    antecedent: 'High Torque (> 52 Nm) + High Tool Wear (> 180 min)',
    consequent: 'Elevated Failure Risk',
    support: 0.021,
    confidence: 0.824,
    lift: 24.3,
    isDemoData: true,
  },
  {
    id: 'RULE-2',
    antecedent: 'High ΔT (> 11 °C) + Low Rotational Speed (< 1,350 RPM)',
    consequent: 'Potential Cooling or Load Issue',
    support: 0.016,
    confidence: 0.742,
    lift: 19.8,
    isDemoData: true,
  },
  {
    id: 'RULE-3',
    antecedent: 'Build Quality L + Strain Index (> 9,500 Nm·min)',
    consequent: 'Accelerated Tool Degradation',
    support: 0.029,
    confidence: 0.685,
    lift: 14.1,
    isDemoData: true,
  },
]

export const DEMO_RECOMMENDATIONS: MaintenanceRecommendation[] = [
  {
    id: 'REC-01',
    machineId: 'CNC-001',
    riskLevel: 'High',
    detectedCondition: 'Tool Wear 221 min + Torque 66.4 Nm (ΔT 12.1 °C)',
    reason: 'Combined excessive tool wear and high cutting resistance exceed safe operating margin.',
    recommendedAction: 'Replace Tool',
    priority: 'Immediate',
    estimatedDowntimeMin: 15,
    status: 'Pending',
  },
  {
    id: 'REC-02',
    machineId: 'CNC-004',
    riskLevel: 'High',
    detectedCondition: 'Mechanical Power 8,284 W + Torque 61.8 Nm',
    reason: 'Sustained spindle overload increases thermal stress and fracture likelihood.',
    recommendedAction: 'Reduce Load',
    priority: 'Immediate',
    estimatedDowntimeMin: 10,
    status: 'Pending',
  },
  {
    id: 'REC-03',
    machineId: 'CNC-008',
    riskLevel: 'High',
    detectedCondition: 'ΔT 11.7 °C + Tool Wear 184 min',
    reason: 'Thermal dissipation lag paired with late-stage tool wear.',
    recommendedAction: 'Inspect Coolant',
    priority: 'High',
    estimatedDowntimeMin: 20,
    status: 'Scheduled',
  },
  {
    id: 'REC-04',
    machineId: 'CNC-002',
    riskLevel: 'Medium',
    detectedCondition: 'Torque 52.4 Nm at 1,385 RPM',
    reason: 'Moderate torque elevation indicates early cutting-edge dulling.',
    recommendedAction: 'Reduce Load',
    priority: 'Scheduled',
    estimatedDowntimeMin: 10,
    status: 'Pending',
  },
]

export const DEMO_Q_LEARNING: QLearningInsight = {
  machineId: 'CNC-001',
  currentToolWearMin: 221,
  currentFailureRiskPercent: 94,
  experimentalThresholdMin: 180,
  recommendedDecision: 'Replace Cutting Tool Immediately (Action 1)',
  estimatedCostUsd: 4950,
  downtimeComparison: {
    earlyReplacementCostUsd: 8400,
    optimalPolicyCostUsd: 4950,
    excessiveWearCostUsd: 14800,
  },
  isDemoPolicy: true,
}

export const DEMO_FEATURE_IMPORTANCE: FeatureImportanceItem[] = [
  {
    feature: 'Rotational Speed [rpm]',
    importance: 0.224,
    description: 'Spindle deceleration under heavy cut correlates with overload risk.',
  },
  {
    feature: 'Torque [Nm]',
    importance: 0.186,
    description: 'Direct cutting resistance exerted on the milling cutter.',
  },
  {
    feature: 'Mechanical Power [W]',
    importance: 0.168,
    description: 'Engineered product of torque and angular velocity.',
  },
  {
    feature: 'Tool Wear [min]',
    importance: 0.142,
    description: 'Cumulative blade wear; empirical risk rises sharply past 180 min.',
  },
  {
    feature: 'Strain Index [Nm·min]',
    importance: 0.118,
    description: 'Engineered indicator capturing joint torque and wear fatigue.',
  },
  {
    feature: 'Temp Difference ΔT [°C]',
    importance: 0.084,
    description: 'Thermal gradient between cutting process and ambient air.',
  },
  {
    feature: 'Build Quality [L/M/H]',
    importance: 0.078,
    description: 'Ordinal material tier affecting structural tolerance.',
  },
]

export const DEMO_MODEL_STATUS: ModelStatusInfo = {
  modelName: 'Random Forest Classifier (Scikit-Learn Pipeline)',
  status: 'Demo Mode',
  classImbalanceStrategy: "class_weight='balanced'",
  lastPredictionTimestamp: '2026-12-15 23:45 UTC',
  totalPredictions: 10000,
  metrics: {
    accuracy: null,
    precision: null,
    recall: null,
    f1Score: null,
    rocAuc: null,
  },
}

export const SAMPLE_CSV_CONTENT = `Product ID,Type,Air temperature [K],Process temperature [K],Rotational speed [rpm],Torque [Nm],Tool wear [min]
L47181,L,300.2,312.3,1245,66.4,221
L47209,L,299.9,311.7,1280,61.8,198
M14892,M,299.3,311.0,1315,57.5,184
M14860,M,299.1,309.5,1385,52.4,158
L47302,L,298.5,308.2,1440,46.2,142
H29415,H,298.2,306.9,1525,41.0,96
H29488,H,297.9,306.0,1610,36.5,64
M14910,M,298.1,306.3,1575,38.4,78
`
