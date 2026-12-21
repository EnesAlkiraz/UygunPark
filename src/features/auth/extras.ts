import { z } from 'zod'
import { normalizeVehicleClass, type VehicleClass } from '@/constants/vehicleTypes'
import { DEFAULT_DOOR_CLEARANCE, DOOR_CLEARANCES, type DoorClearance } from '@/types'

const extrasSchema = z.object({
  vehicleClass: z.string().nullable(),
  doorClearance: z.enum(DOOR_CLEARANCES),
  deletionRequested: z.boolean(),
})

export type ProfileExtras = {
  vehicleClass: VehicleClass | null
  doorClearance: DoorClearance
  deletionRequested: boolean
}

function extrasKey(userId: string): string {
  return `uygunpark.profile.${userId}`
}

function readStorage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

export function readProfileExtras(userId: string): ProfileExtras {
  const fallback: ProfileExtras = {
    vehicleClass: null,
    doorClearance: DEFAULT_DOOR_CLEARANCE,
    deletionRequested: false,
  }
  const raw = readStorage()?.getItem(extrasKey(userId))
  if (!raw) return fallback
  try {
    const parsed: unknown = JSON.parse(raw) as unknown
    const result = extrasSchema.safeParse(parsed)
    if (!result.success) return fallback
    return {
      ...result.data,
      vehicleClass: normalizeVehicleClass(result.data.vehicleClass),
    }
  } catch {
    return fallback
  }
}

export function writeProfileExtras(userId: string, extras: ProfileExtras): void {
  readStorage()?.setItem(extrasKey(userId), JSON.stringify(extras))
}

export function clearProfileExtras(userId: string): void {
  readStorage()?.removeItem(extrasKey(userId))
}

export function mergeVehicleClass(
  extrasClass: VehicleClass | null,
  dbClass: VehicleClass | null,
): VehicleClass | null {
  return extrasClass ?? dbClass
}

export function mergeDoorClearance(value: DoorClearance | null | undefined): DoorClearance {
  return value ?? DEFAULT_DOOR_CLEARANCE
}
