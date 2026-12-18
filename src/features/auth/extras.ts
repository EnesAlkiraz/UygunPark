import { z } from 'zod'
import { DEFAULT_DOOR_CLEARANCE, DOOR_CLEARANCES, VEHICLE_CLASSES, type DoorClearance, type VehicleClass } from '@/types'

const extrasSchema = z.object({
  vehicleClass: z.enum(VEHICLE_CLASSES).nullable(),
  doorClearance: z.enum(DOOR_CLEARANCES),
  deletionRequested: z.boolean(),
})

export type ProfileExtras = z.infer<typeof extrasSchema>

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
    return result.success ? result.data : fallback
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
