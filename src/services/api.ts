import {
  DEMO_ALERTS,
  DEMO_ASSOCIATION_RULES,
  DEMO_CLUSTERS,
  DEMO_FEATURE_IMPORTANCE,
  DEMO_MACHINES,
  DEMO_MODEL_STATUS,
  DEMO_OPERATING_ACTIVITY,
  DEMO_Q_LEARNING,
  DEMO_RECOMMENDATIONS,
} from '@/data/mockData'
import {
  classifyMachineStatus,
  classifyRiskLevel,
  computeDemoFailureProbability,
  computeEngineeredFeatures,
  suggestDemoMaintenanceAction,
} from '@/lib/physics'
import type {
  AssociationRuleItem,
  BuildQuality,
  ClusterSummary,
  CsvValidationSummary,
  FeatureImportanceItem,
  MachineAlert,
  MachineRecord,
  MaintenanceRecommendation,
  ModelStatusInfo,
  OperatingActivityPoint,
  QLearningInsight,
  UploadAnalysisResult,
} from '@/types/maintenance'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

function resolveEndpoint(endpoint: string): string {
  const clean = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint
  if (API_BASE_URL) {
    return `${API_BASE_URL.replace(/\/$/, '')}/${clean}`
  }
  return new URL(clean, window.location.href).toString()
}

async function requestJson<T>(endpoint: string, init?: RequestInit): Promise<T> {
  const res = await fetch(resolveEndpoint(endpoint), init)
  const contentType = res.headers.get('content-type') ?? ''
  if (!res.ok || !contentType.includes('application/json')) {
    throw new Error(`API error (${res.status}): ${res.statusText}`)
  }
  return (await res.json()) as T
}

export async function fetchMachines(): Promise<{ data: MachineRecord[]; isDemo: boolean }> {
  try {
    const data = await requestJson<MachineRecord[]>('/api/machines')
    return { data, isDemo: false }
  } catch {
    return { data: DEMO_MACHINES, isDemo: true }
  }
}

export async function fetchMachineById(
  id: string
): Promise<{ data: MachineRecord | undefined; isDemo: boolean }> {
  try {
    const data = await requestJson<MachineRecord>(`/api/machines/${encodeURIComponent(id)}`)
    return { data, isDemo: false }
  } catch {
    return { data: DEMO_MACHINES.find((m) => m.id === id), isDemo: true }
  }
}

export async function fetchAnalytics(): Promise<{
  operatingActivity: OperatingActivityPoint[]
  alerts: MachineAlert[]
  clusters: ClusterSummary[]
  featureImportance: FeatureImportanceItem[]
  modelStatus: ModelStatusInfo
  isDemo: boolean
}> {
  try {
    const data = await requestJson<{
      operatingActivity: OperatingActivityPoint[]
      alerts: MachineAlert[]
      clusters: ClusterSummary[]
      featureImportance: FeatureImportanceItem[]
      modelStatus: ModelStatusInfo
    }>('/api/analytics')
    return { ...data, isDemo: false }
  } catch {
    return {
      operatingActivity: DEMO_OPERATING_ACTIVITY,
      alerts: DEMO_ALERTS,
      clusters: DEMO_CLUSTERS,
      featureImportance: DEMO_FEATURE_IMPORTANCE,
      modelStatus: DEMO_MODEL_STATUS,
      isDemo: true,
    }
  }
}

export async function fetchAssociationRules(): Promise<{
  data: AssociationRuleItem[]
  isDemo: boolean
}> {
  try {
    const data = await requestJson<AssociationRuleItem[]>('/api/association-rules')
    return { data, isDemo: false }
  } catch {
    return { data: DEMO_ASSOCIATION_RULES, isDemo: true }
  }
}

export async function fetchRecommendations(): Promise<{
  recommendations: MaintenanceRecommendation[]
  qLearning: QLearningInsight
  isDemo: boolean
}> {
  try {
    const data = await requestJson<{
      recommendations: MaintenanceRecommendation[]
      qLearning: QLearningInsight
    }>('/api/recommendations')
    return { ...data, isDemo: false }
  } catch {
    return {
      recommendations: DEMO_RECOMMENDATIONS,
      qLearning: DEMO_Q_LEARNING,
      isDemo: true,
    }
  }
}

export async function simulateSensorPrediction(payload: {
  temperatureC: number
  airTemperatureC: number
  rotationalSpeedRpm: number
  torqueNm: number
  toolWearMin: number
  buildQuality: BuildQuality
}): Promise<{ failureProbability: number; isDemoPrediction: boolean }> {
  try {
    const data = await requestJson<{ failureProbability: number }>('/api/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return { failureProbability: data.failureProbability, isDemoPrediction: false }
  } catch {
    return {
      failureProbability: computeDemoFailureProbability(payload),
      isDemoPrediction: true,
    }
  }
}

const REQUIRED_COLUMN_GROUPS: { label: string; aliases: string[] }[] = [
  { label: 'Temperature', aliases: ['Process temperature [K]', 'Temperature', 'temperatureC'] },
  { label: 'Rotational Speed', aliases: ['Rotational speed [rpm]', 'Rotational Speed', 'rotationalSpeedRpm'] },
  { label: 'Torque', aliases: ['Torque [Nm]', 'Torque', 'torqueNm'] },
  { label: 'Tool Wear', aliases: ['Tool wear [min]', 'Tool Wear', 'toolWearMin'] },
  { label: 'Build Quality', aliases: ['Type', 'Build Quality', 'buildQuality'] },
]

export function validateCsvText(fileName: string, fileSizeBytes: number, text: string): CsvValidationSummary {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  if (lines.length < 2) {
    return {
      fileName,
      fileSizeBytes,
      totalRecords: 0,
      machineCount: 0,
      missingValues: 0,
      duplicateRecords: 0,
      detectedColumns: [],
      missingRequiredColumns: REQUIRED_COLUMN_GROUPS.map((g) => g.label),
      isValid: false,
      previewRows: [],
    }
  }

  const headers = lines[0].split(',').map((h) => h.trim())
  const missingRequiredColumns = REQUIRED_COLUMN_GROUPS.filter(
    (group) => !group.aliases.some((alias) => headers.includes(alias))
  ).map((g) => g.label)

  const seenRows = new Set<string>()
  let duplicateRecords = 0
  let missingValues = 0
  const machineIds = new Set<string>()
  const previewRows: Record<string, string | number>[] = []

  const idIdx = headers.findIndex((h) => ['Product ID', 'Machine ID', 'id'].includes(h))

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i]
    if (seenRows.has(rawLine)) duplicateRecords++
    seenRows.add(rawLine)

    const cells = rawLine.split(',').map((c) => c.trim())
    const rowObj: Record<string, string | number> = {}
    headers.forEach((h, idx) => {
      const val = cells[idx] ?? ''
      if (val === '' || val.toLowerCase() === 'nan' || val.toLowerCase() === 'null') {
        missingValues++
      }
      const num = Number(val)
      rowObj[h] = val !== '' && !Number.isNaN(num) ? num : val
    })

    if (idIdx >= 0 && cells[idIdx]) {
      machineIds.add(cells[idIdx])
    } else {
      machineIds.add(`ROW-${i}`)
    }

    if (previewRows.length < 8) {
      previewRows.push(rowObj)
    }
  }

  return {
    fileName,
    fileSizeBytes,
    totalRecords: lines.length - 1,
    machineCount: machineIds.size,
    missingValues,
    duplicateRecords,
    detectedColumns: headers,
    missingRequiredColumns,
    isValid: missingRequiredColumns.length === 0 && lines.length > 1,
    previewRows,
  }
}

export async function runCsvAiAnalysis(
  file: File,
  csvText: string
): Promise<UploadAnalysisResult> {
  try {
    const formData = new FormData()
    formData.append('file', file)
    const data = await requestJson<UploadAnalysisResult>('/api/upload', {
      method: 'POST',
      body: formData,
    })
    return data
  } catch {
    // Fallback local demonstration inference when no Python backend is running
  }
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
  const headers = lines[0].split(',').map((h) => h.trim())

  const colIndex = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h))
  const idIdx = colIndex(['Product ID', 'Machine ID', 'id'])
  const typeIdx = colIndex(['Type', 'Build Quality', 'buildQuality'])
  const airIdx = colIndex(['Air temperature [K]', 'Air Temperature', 'airTemperatureC'])
  const procIdx = colIndex(['Process temperature [K]', 'Temperature', 'temperatureC'])
  const rpmIdx = colIndex(['Rotational speed [rpm]', 'Rotational Speed', 'rotationalSpeedRpm'])
  const torqueIdx = colIndex(['Torque [Nm]', 'Torque', 'torqueNm'])
  const wearIdx = colIndex(['Tool wear [min]', 'Tool Wear', 'toolWearMin'])

  const machines: MachineRecord[] = []
  const maxRows = Math.min(lines.length - 1, 200)

  for (let i = 1; i <= maxRows; i++) {
    const cells = lines[i].split(',').map((c) => c.trim())
    const rawProc = Number(cells[procIdx] ?? 310)
    const temperatureC = rawProc > 200 ? Number((rawProc - 273.15).toFixed(1)) : rawProc
    const rawAir = airIdx >= 0 ? Number(cells[airIdx] ?? 298) : 298
    const airTemperatureC = rawAir > 200 ? Number((rawAir - 273.15).toFixed(1)) : rawAir
    const rotationalSpeedRpm = Number(cells[rpmIdx] ?? 1500)
    const torqueNm = Number(cells[torqueIdx] ?? 40)
    const toolWearMin = Number(cells[wearIdx] ?? 80)
    const rawQuality = (cells[typeIdx] ?? 'M').toUpperCase()
    const buildQuality: BuildQuality =
      rawQuality === 'L' || rawQuality === 'H' ? rawQuality : 'M'

    const prob = computeDemoFailureProbability({
      temperatureC,
      airTemperatureC,
      rotationalSpeedRpm,
      torqueNm,
      toolWearMin,
      buildQuality,
    })
    const { tempDifferenceC } = computeEngineeredFeatures(
      temperatureC,
      airTemperatureC,
      rotationalSpeedRpm,
      torqueNm,
      toolWearMin
    )
    const machineId = idIdx >= 0 && cells[idIdx] ? cells[idIdx] : `M-${String(i).padStart(3, '0')}`
    const action = suggestDemoMaintenanceAction({
      probabilityPercent: prob,
      torqueNm,
      toolWearMin,
      tempDifferenceC,
    })

    machines.push({
      id: machineId,
      productId: machineId,
      name: `Uploaded Unit ${machineId}`,
      buildQuality,
      temperatureC,
      airTemperatureC,
      rotationalSpeedRpm,
      torqueNm,
      toolWearMin,
      failureProbability: prob,
      status: classifyMachineStatus(prob),
      riskLevel: classifyRiskLevel(prob),
      cluster: toolWearMin >= 180 ? 'High Wear' : torqueNm >= 52 ? 'High Load' : 'Normal Operation',
      isAnomaly: prob >= 75,
      lastUpdated: new Date().toISOString().slice(0, 16).replace('T', ' '),
      recommendedAction: action,
      history: [],
    })
  }

  const sorted = [...machines].sort((a, b) => b.failureProbability - a.failureProbability)
  const predictedFailures = sorted.filter((m) => m.failureProbability >= 50).length
  const anomaliesDetected = sorted.filter((m) => m.isAnomaly).length

  const recommendations: MaintenanceRecommendation[] = sorted
    .filter((m) => m.recommendedAction !== 'Continue Operation')
    .slice(0, 6)
    .map((m, idx) => ({
      id: `UPL-REC-${idx + 1}`,
      machineId: m.id,
      riskLevel: m.riskLevel,
      detectedCondition: `Torque ${m.torqueNm} Nm, Wear ${m.toolWearMin} min, Temp ${m.temperatureC} °C`,
      reason: 'Elevated multivariate sensor load detected in uploaded telemetry.',
      recommendedAction: m.recommendedAction as Exclude<typeof m.recommendedAction, 'Continue Operation'>,
      priority: m.failureProbability >= 70 ? 'Immediate' : 'High',
      estimatedDowntimeMin: m.recommendedAction === 'Replace Tool' ? 15 : 10,
      status: 'Pending',
    }))

  return {
    isDemoResult: true,
    analyzedAt: new Date().toLocaleTimeString(),
    totalRecords: lines.length - 1,
    predictedFailures,
    anomaliesDetected,
    machines: sorted,
    rules: DEMO_ASSOCIATION_RULES,
    recommendations,
  }
}
