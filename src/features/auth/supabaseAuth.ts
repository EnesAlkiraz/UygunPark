import { CONSENT_VERSIONS } from '@/features/auth/constants'
import { clearProfileExtras, readProfileExtras, writeProfileExtras } from '@/features/auth/extras'
import { authRedirectUrl } from '@/lib/redirect'
import { getSupabaseClient } from '@/lib/supabase'
import { fromDbVehicle, toDbVehicle } from '@/features/profile/vehicle'
import {
  DEFAULT_DOOR_CLEARANCE,
  type AuthSession,
  type ConsentKey,
  type ConsentRecord,
  type DbLengthBand,
  type DbVehicleClass,
  type Profile,
  type ProfileDraft,
} from '@/types'
import { z } from 'zod'
import type { Session } from '@supabase/supabase-js'

const profileRowSchema = z.object({
  id: z.string(),
  display_name: z.string().nullable(),
  declared_adult: z.boolean(),
})

const vehicleRowSchema = z.object({
  vehicle_class: z.enum(['motorcycle', 'car', 'suv']),
  length_band: z.enum(['lt_4m', 'm_4_to_4_5', 'gt_4_5']),
})

const consentRowSchema = z.object({
  document_key: z.enum(['aydinlatma', 'kullanim']),
  document_version: z.string(),
})

function client() {
  const supabase = getSupabaseClient()
  if (!supabase) {
    throw new Error('Supabase yapılandırılmadı.')
  }
  return supabase
}

function toAuthSession(session: Session): AuthSession {
  return {
    user: {
      id: session.user.id,
      email: session.user.email ?? '',
      emailVerified: Boolean(session.user.email_confirmed_at),
    },
    expiresAt: new Date(session.expires_at ? session.expires_at * 1000 : Date.now()).toISOString(),
  }
}

function mapUserVerified(emailConfirmedAt: string | null | undefined): boolean {
  return Boolean(emailConfirmedAt)
}

export function subscribeSupabaseAuth(listener: (session: AuthSession | null) => void): () => void {
  const supabase = client()
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    listener(session ? toAuthSession(session) : null)
  })
  return () => data.subscription.unsubscribe()
}

export async function supabaseGetSession(): Promise<AuthSession | null> {
  const { data, error } = await client().auth.getSession()
  if (error) throw error
  return data.session ? toAuthSession(data.session) : null
}

export async function supabaseRefreshSession(): Promise<AuthSession | null> {
  const { data, error } = await client().auth.refreshSession()
  if (error) throw error
  return data.session ? toAuthSession(data.session) : null
}

export async function supabaseSignIn(email: string, password: string): Promise<AuthSession> {
  const { data, error } = await client().auth.signInWithPassword({ email, password })
  if (error || !data.session) {
    throw error ?? new Error('invalid login')
  }
  return toAuthSession(data.session)
}

export async function supabaseSignUp(input: {
  email: string
  password: string
  declaredAdult: boolean
}): Promise<{ session: AuthSession | null; needsEmailVerification: boolean }> {
  const { data, error } = await client().auth.signUp({
    email: input.email,
    password: input.password,
    options: { emailRedirectTo: authRedirectUrl('/auth/geri') },
  })
  if (error) throw error
  const session = data.session ? toAuthSession(data.session) : null
  if (session) {
    await writeConsents(session.user.id)
    if (input.declaredAdult) {
      await client()
        .from('profiles')
        .update({ declared_adult: true })
        .eq('id', session.user.id)
    }
  }
  return {
    session,
    needsEmailVerification: !session || !mapUserVerified(data.user?.email_confirmed_at),
  }
}

export async function supabaseSignOut(): Promise<void> {
  const { error } = await client().auth.signOut()
  if (error) throw error
}

export async function supabaseRequestPasswordReset(email: string): Promise<void> {
  const { error } = await client().auth.resetPasswordForEmail(email, {
    redirectTo: authRedirectUrl('/parola-yenile'),
  })
  if (error) throw error
}

export async function supabaseUpdatePassword(password: string): Promise<void> {
  const { error } = await client().auth.updateUser({ password })
  if (error) throw error
}

export async function supabaseResendVerification(email: string): Promise<void> {
  const { error } = await client().auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: authRedirectUrl('/auth/geri') },
  })
  if (error) throw error
}

async function writeConsents(userId: string): Promise<void> {
  const rows = [
    { user_id: userId, document_key: 'aydinlatma', document_version: CONSENT_VERSIONS.aydinlatma },
    { user_id: userId, document_key: 'kullanim', document_version: CONSENT_VERSIONS.kullanim },
  ]
  const { error } = await client().from('consents').insert(rows)
  if (error && !/duplicate|unique/i.test(error.message)) {
    throw error
  }
}

export async function supabaseLoadProfile(userId: string): Promise<Profile> {
  const supabase = client()
  const extras = readProfileExtras(userId)
  const [{ data: profileData, error: profileError }, { data: vehicleData }, { data: consentData }] =
    await Promise.all([
      supabase.from('profiles').select('id, display_name, declared_adult').eq('id', userId).maybeSingle(),
      supabase.from('vehicles').select('vehicle_class, length_band').eq('user_id', userId).limit(1),
      supabase.from('consents').select('document_key, document_version').eq('user_id', userId),
    ])
  if (profileError) throw profileError

  const profile = profileData ? profileRowSchema.parse(profileData) : { id: userId, display_name: null, declared_adult: false }
  const vehicle = Array.isArray(vehicleData) && vehicleData[0] ? vehicleRowSchema.safeParse(vehicleData[0]) : null
  const dbVehicle = vehicle?.success
    ? fromDbVehicle(vehicle.data.vehicle_class as DbVehicleClass, vehicle.data.length_band as DbLengthBand)
    : null
  const consents: ConsentRecord[] = Array.isArray(consentData)
    ? consentData.flatMap((row) => {
        const parsed = consentRowSchema.safeParse(row)
        if (!parsed.success) return []
        return [{ documentKey: parsed.data.document_key as ConsentKey, documentVersion: parsed.data.document_version }]
      })
    : []

  return {
    id: profile.id,
    displayName: profile.display_name,
    declaredAdult: profile.declared_adult,
    vehicleClass: extras.vehicleClass ?? dbVehicle,
    doorClearance: extras.doorClearance ?? DEFAULT_DOOR_CLEARANCE,
    consents,
    deletionRequested: extras.deletionRequested,
  }
}

export async function supabaseSaveProfile(userId: string, draft: ProfileDraft): Promise<Profile> {
  const supabase = client()
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ display_name: draft.displayName, declared_adult: draft.declaredAdult })
    .eq('id', userId)
  if (profileError) throw profileError

  const mapped = toDbVehicle(draft.vehicleClass)
  const { data: existing } = await supabase.from('vehicles').select('id').eq('user_id', userId).limit(1)
  const existingId = Array.isArray(existing) && existing[0] && typeof existing[0] === 'object' && 'id' in existing[0]
    ? z.string().safeParse(existing[0].id)
    : null
  if (existingId?.success) {
    const { error } = await supabase
      .from('vehicles')
      .update({ vehicle_class: mapped.vehicle_class, length_band: mapped.length_band })
      .eq('id', existingId.data)
    if (error) throw error
  } else {
    const { error } = await supabase.from('vehicles').insert({
      user_id: userId,
      vehicle_class: mapped.vehicle_class,
      length_band: mapped.length_band,
    })
    if (error) throw error
  }

  writeProfileExtras(userId, {
    vehicleClass: draft.vehicleClass,
    doorClearance: draft.doorClearance,
    deletionRequested: false,
  })
  await writeConsents(userId)
  return supabaseLoadProfile(userId)
}

export async function supabaseRequestDeletion(userId: string): Promise<void> {
  const supabase = client()
  const extras = readProfileExtras(userId)
  await supabase.from('vehicles').delete().eq('user_id', userId)
  await supabase.from('profiles').update({ display_name: 'Anonim', declared_adult: false }).eq('id', userId)

  const { data: files } = await supabase.storage.from('spot-photos').list(userId)
  if (files && files.length > 0) {
    const paths = files.map((file) => `${userId}/${file.name}`)
    await supabase.storage.from('spot-photos').remove(paths)
  }

  writeProfileExtras(userId, {
    ...extras,
    vehicleClass: null,
    deletionRequested: true,
  })
  const { error } = await supabase.auth.signOut()
  if (error) throw error
  clearProfileExtras(userId)
}
