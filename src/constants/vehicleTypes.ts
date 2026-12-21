export const VEHICLE_CLASSES = ['motorcycle', 'car', 'suv', 'commercial'] as const
export type VehicleClass = (typeof VEHICLE_CLASSES)[number]
export type DbVehicleClass = VehicleClass

export const VEHICLE_CLASS_LABELS: Record<VehicleClass, string> = {
  motorcycle: 'Motosiklet',
  car: 'Otomobil',
  suv: 'SUV',
  commercial: 'Ticari araç',
}

const LEGACY_VEHICLE_MAP: Record<string, VehicleClass> = {
  motorcycle: 'motorcycle',
  car: 'car',
  suv: 'suv',
  commercial: 'commercial',
  binek: 'car',
  sedan: 'car',
  ticari: 'commercial',
}

export function isVehicleClass(value: unknown): value is VehicleClass {
  return VEHICLE_CLASSES.some((item) => item === value)
}

export function normalizeVehicleClass(value: unknown): VehicleClass | null {
  if (typeof value !== 'string') return null
  return LEGACY_VEHICLE_MAP[value] ?? null
}

export function defaultLengthBand(
  vehicleClass: VehicleClass,
): 'lt_4m' | 'm_4_to_4_5' | 'gt_4_5' {
  if (vehicleClass === 'motorcycle') return 'lt_4m'
  if (vehicleClass === 'car') return 'm_4_to_4_5'
  return 'gt_4_5'
}
