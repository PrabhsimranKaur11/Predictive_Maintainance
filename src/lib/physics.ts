import type {
  BuildQuality,
  EngineeredFeatures,
  MachineStatus,
  MaintenanceActionType,
  RiskLevel,
} from '@/types/maintenance'

export const REFERENCE_AIR_TEMP_C = 25.0

/**
 * Computes physics-aware engineered features from raw sensor readings.
 * - ΔT = Current Temperature − Reference Temperature
 * - P = Torque × Angular Velocity (rad/s)
 * - Strain Index = Torque × Tool Wear (engineered indicator, not a standard physical strain measurement)
 */
export function computeEngineeredFeatures(
  temperatureC: number,
  referenceTemperatureC: number,
  rotationalSpeedRpm: number,
  torqueNm: number,
  toolWearMin: number
): EngineeredFeatures {
  const tempDifferenceC = Number((temperatureC - referenceTemperatureC).toFixed(2))
  const angularVelocityRadPerSec = (rotationalSpeedRpm * 2 * Math.PI) / 60
  const mechanicalPowerW = Number((torqueNm * angularVelocityRadPerSec).toFixed(1))
  const strainIndex = Number((torqueNm * toolWearMin).toFixed(0))

  return {
    tempDifferenceC,
    mechanicalPowerW,
    strainIndex,
  }
}

/**
 * Consistent risk boundary classification:
 * - Low: [0, 30)
 * - Medium: [30, 70)
 * - High: [70, 100]
 */
export function classifyRiskLevel(probabilityPercent: number): RiskLevel {
  if (probabilityPercent < 30) return 'Low'
  if (probabilityPercent < 70) return 'Medium'
  return 'High'
}

export function classifyMachineStatus(probabilityPercent: number): MachineStatus {
  if (probabilityPercent < 30) return 'Healthy'
  if (probabilityPercent < 70) return 'Warning'
  return 'Critical'
}

/**
 * Clearly labeled demonstration calculation used ONLY when the Python ML backend
 * is unavailable. Never presented as an actual Random Forest prediction.
 */
export function computeDemoFailureProbability(params: {
  temperatureC: number
  airTemperatureC: number
  rotationalSpeedRpm: number
  torqueNm: number
  toolWearMin: number
  buildQuality: BuildQuality
}): number {
  const { temperatureC, airTemperatureC, rotationalSpeedRpm, torqueNm, toolWearMin, buildQuality } =
    params
  const { tempDifferenceC, mechanicalPowerW, strainIndex } = computeEngineeredFeatures(
    temperatureC,
    airTemperatureC,
    rotationalSpeedRpm,
    torqueNm,
    toolWearMin
  )

  let score = 4
  if (torqueNm > 48) score += (torqueNm - 48) * 1.9
  if (toolWearMin > 140) score += (toolWearMin - 140) * 0.45
  if (tempDifferenceC > 10.5) score += (tempDifferenceC - 10.5) * 6.5
  if (rotationalSpeedRpm < 1350) score += (1350 - rotationalSpeedRpm) * 0.08
  if (mechanicalPowerW > 8500) score += (mechanicalPowerW - 8500) * 0.008
  if (strainIndex > 9000) score += (strainIndex - 9000) * 0.004
  if (buildQuality === 'L') score += 6
  if (buildQuality === 'H') score -= 4

  return Math.max(2, Math.min(99, Math.round(score)))
}

export function suggestDemoMaintenanceAction(params: {
  probabilityPercent: number
  torqueNm: number
  toolWearMin: number
  tempDifferenceC: number
}): MaintenanceActionType {
  const { probabilityPercent, torqueNm, toolWearMin, tempDifferenceC } = params
  if (probabilityPercent < 30 && toolWearMin < 180) {
    return 'Continue Operation'
  }
  if (toolWearMin >= 180) return 'Replace Tool'
  if (tempDifferenceC >= 11.2) return 'Inspect Coolant'
  if (torqueNm >= 52) return 'Reduce Load'
  return 'Replace Tool'
}
