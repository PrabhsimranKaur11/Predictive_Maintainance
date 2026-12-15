export type BuildQuality = 'L' | 'M' | 'H'

export type RiskLevel = 'Low' | 'Medium' | 'High'

export type MachineStatus = 'Healthy' | 'Warning' | 'Critical'

export type OperatingRegime = 'Normal Operation' | 'High Load' | 'High Wear'

export type MaintenanceActionType =
  | 'Replace Tool'
  | 'Reduce Load'
  | 'Inspect Coolant'
  | 'Continue Operation'

export interface TelemetryPoint {
  timestamp: string
  temperatureC: number
  rotationalSpeedRpm: number
  torqueNm: number
  toolWearMin: number
  failureProbability: number
}

export interface EngineeredFeatures {
  tempDifferenceC: number
  mechanicalPowerW: number
  strainIndex: number
}

export interface MachineRecord {
  id: string
  productId: string
  name: string
  buildQuality: BuildQuality
  temperatureC: number
  airTemperatureC: number
  rotationalSpeedRpm: number
  torqueNm: number
  toolWearMin: number
  failureProbability: number // 0 - 100
  previousRank?: number
  status: MachineStatus
  riskLevel: RiskLevel
  cluster: OperatingRegime
  isAnomaly: boolean
  lastUpdated: string
  recommendedAction: MaintenanceActionType
  history: TelemetryPoint[]
}

export interface MachineAlert {
  id: string
  machineId: string
  issue: string
  severity: 'Critical' | 'Warning' | 'Info'
  timestamp: string
  recommendedAction: MaintenanceActionType
}

export interface OperatingActivityPoint {
  date: string
  normalActivity: number
  highRiskActivity: number
}

export interface ClusterSummary {
  regime: OperatingRegime
  machineCount: number
  avgTemperatureC: number
  avgSpeedRpm: number
  avgTorqueNm: number
  avgToolWearMin: number
  failureRatePercent: number
  color: string
}

export interface AssociationRuleItem {
  id: string
  antecedent: string
  consequent: string
  support: number
  confidence: number
  lift: number
  isDemoData: boolean
}

export interface MaintenanceRecommendation {
  id: string
  machineId: string
  riskLevel: RiskLevel
  detectedCondition: string
  reason: string
  recommendedAction: Exclude<MaintenanceActionType, 'Continue Operation'>
  priority: 'Immediate' | 'High' | 'Scheduled'
  estimatedDowntimeMin?: number
  status: 'Pending' | 'Scheduled' | 'Resolved'
}

export interface QLearningInsight {
  machineId: string
  currentToolWearMin: number
  currentFailureRiskPercent: number
  experimentalThresholdMin: number
  recommendedDecision: string
  estimatedCostUsd?: number
  downtimeComparison: {
    earlyReplacementCostUsd: number
    optimalPolicyCostUsd: number
    excessiveWearCostUsd: number
  }
  isDemoPolicy: boolean
}

export interface FeatureImportanceItem {
  feature: string
  importance: number
  description: string
}

export interface ModelStatusInfo {
  modelName: string
  status: 'Demo Mode' | 'Connected' | 'Not Evaluated'
  classImbalanceStrategy: string
  lastPredictionTimestamp: string
  totalPredictions: number
  metrics: {
    accuracy: number | null
    precision: number | null
    recall: number | null
    f1Score: number | null
    rocAuc: number | null
  }
}

export interface CsvValidationSummary {
  fileName: string
  fileSizeBytes: number
  totalRecords: number
  machineCount: number
  missingValues: number
  duplicateRecords: number
  detectedColumns: string[]
  missingRequiredColumns: string[]
  isValid: boolean
  previewRows: Record<string, string | number>[]
}

export interface UploadAnalysisResult {
  isDemoResult: boolean
  analyzedAt: string
  totalRecords: number
  predictedFailures: number
  anomaliesDetected: number
  machines: MachineRecord[]
  rules: AssociationRuleItem[]
  recommendations: MaintenanceRecommendation[]
}
