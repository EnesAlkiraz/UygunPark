import {
  defaultLengthBand,
  normalizeVehicleClass,
  type VehicleClass,
} from '@/constants/vehicleTypes'
import { DEFAULT_DOOR_CLEARANCE, type DbLengthBand, type DbVehicleClass } from '@/types'

export function toDbVehicle(vehicleClass: VehicleClass): {
  vehicle_class: DbVehicleClass
  length_band: DbLengthBand
} {
  const normalized = normalizeVehicleClass(vehicleClass) ?? 'car'
  return { vehicle_class: normalized, length_band: defaultLengthBand(normalized) }
}

export function fromDbVehicle(
  vehicleClass: DbVehicleClass | string | null | undefined,
): VehicleClass | null {
  return normalizeVehicleClass(vehicleClass)
}

export function isProfileComplete(input: {
  displayName: string | null
  vehicleClass: VehicleClass | null
  declaredAdult: boolean
}): boolean {
  return Boolean(input.displayName && input.vehicleClass && input.declaredAdult)
}

export { DEFAULT_DOOR_CLEARANCE }
