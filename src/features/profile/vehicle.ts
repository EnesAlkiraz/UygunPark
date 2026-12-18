import { DEFAULT_DOOR_CLEARANCE, type DbLengthBand, type DbVehicleClass, type VehicleClass } from '@/types'

export function toDbVehicle(vehicleClass: VehicleClass): {
  vehicle_class: DbVehicleClass
  length_band: DbLengthBand
} {
  switch (vehicleClass) {
    case 'binek':
      return { vehicle_class: 'car', length_band: 'lt_4m' }
    case 'sedan':
      return { vehicle_class: 'car', length_band: 'm_4_to_4_5' }
    case 'suv':
      return { vehicle_class: 'suv', length_band: 'gt_4_5' }
    case 'ticari':
      return { vehicle_class: 'motorcycle', length_band: 'gt_4_5' }
  }
}

export function fromDbVehicle(
  vehicleClass: DbVehicleClass | null | undefined,
  lengthBand: DbLengthBand | null | undefined,
): VehicleClass | null {
  if (vehicleClass === 'suv') return 'suv'
  if (vehicleClass === 'motorcycle') return 'ticari'
  if (vehicleClass === 'car') {
    if (lengthBand === 'lt_4m') return 'binek'
    return 'sedan'
  }
  return null
}

export function isProfileComplete(input: {
  displayName: string | null
  vehicleClass: VehicleClass | null
  declaredAdult: boolean
}): boolean {
  return Boolean(input.displayName && input.vehicleClass && input.declaredAdult)
}

export { DEFAULT_DOOR_CLEARANCE }
