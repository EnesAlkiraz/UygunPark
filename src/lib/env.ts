import { z } from 'zod'

const publishableKeySchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => value.startsWith('sb_publishable_'), {
    message: 'Yalnızca publishable key kabul edilir.',
  })
  .refine((value) => !value.startsWith('sb_secret_') && !/service_role/i.test(value), {
    message: 'Gizli anahtar istemcide kullanılamaz.',
  })

const publicEnvSchema = z
  .object({
    VITE_SUPABASE_URL: z.string().trim().optional().default(''),
    VITE_SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional().default(''),
  })
  .superRefine((value, context) => {
    const hasUrl = value.VITE_SUPABASE_URL.length > 0
    const hasKey = value.VITE_SUPABASE_PUBLISHABLE_KEY.length > 0
    if (!hasUrl && !hasKey) return

    if (!hasUrl || !hasKey) {
      context.addIssue({
        code: 'custom',
        message: 'Supabase URL ve publishable key birlikte verilmelidir.',
      })
      return
    }

    if (!z.string().url().safeParse(value.VITE_SUPABASE_URL).success) {
      context.addIssue({
        code: 'custom',
        message: 'VITE_SUPABASE_URL geçerli bir adres olmalıdır.',
        path: ['VITE_SUPABASE_URL'],
      })
    }

    const keyResult = publishableKeySchema.safeParse(value.VITE_SUPABASE_PUBLISHABLE_KEY)
    if (!keyResult.success) {
      context.addIssue({
        code: 'custom',
        message: 'Yalnızca sb_publishable_ anahtarı kabul edilir.',
        path: ['VITE_SUPABASE_PUBLISHABLE_KEY'],
      })
    }
  })

export type PublicEnv = {
  supabaseUrl: string | null
  publishableKey: string | null
  configured: boolean
}

const invalidEnvError = 'Ortam değişkenleri geçersiz. Yalnızca publishable key kullanılabilir.'

export function parsePublicEnv(input: {
  VITE_SUPABASE_URL?: string | undefined
  VITE_SUPABASE_PUBLISHABLE_KEY?: string | undefined
}): PublicEnv {
  const result = publicEnvSchema.safeParse(input)
  if (!result.success) {
    throw new Error(invalidEnvError)
  }

  if (!result.data.VITE_SUPABASE_URL || !result.data.VITE_SUPABASE_PUBLISHABLE_KEY) {
    return { supabaseUrl: null, publishableKey: null, configured: false }
  }

  return {
    supabaseUrl: result.data.VITE_SUPABASE_URL,
    publishableKey: result.data.VITE_SUPABASE_PUBLISHABLE_KEY,
    configured: true,
  }
}

export function readPublicEnv(): PublicEnv {
  return parsePublicEnv({
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  })
}
