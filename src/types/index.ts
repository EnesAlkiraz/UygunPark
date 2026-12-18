export type { PublicEnv } from '@/lib/env'

export const VEHICLE_CLASSES = ['binek', 'sedan', 'suv', 'ticari'] as const
export type VehicleClass = (typeof VEHICLE_CLASSES)[number]

export const DOOR_CLEARANCES = ['dar', 'normal', 'genis'] as const
export type DoorClearance = (typeof DOOR_CLEARANCES)[number]

export const DEFAULT_DOOR_CLEARANCE: DoorClearance = 'normal'

export const CONSENT_KEYS = ['aydinlatma', 'kullanim'] as const
export type ConsentKey = (typeof CONSENT_KEYS)[number]

export type ConsentRecord = {
  documentKey: ConsentKey
  documentVersion: string
}

export type SessionUser = {
  id: string
  email: string
  emailVerified: boolean
}

export type AuthSession = {
  user: SessionUser
  expiresAt: string
}

export type Profile = {
  id: string
  displayName: string | null
  declaredAdult: boolean
  vehicleClass: VehicleClass | null
  doorClearance: DoorClearance
  consents: ConsentRecord[]
  deletionRequested: boolean
}

export type ProfileDraft = {
  displayName: string
  vehicleClass: VehicleClass
  doorClearance: DoorClearance
  declaredAdult: boolean
}

export type DbVehicleClass = 'motorcycle' | 'car' | 'suv'
export type DbLengthBand = 'lt_4m' | 'm_4_to_4_5' | 'gt_4_5'
