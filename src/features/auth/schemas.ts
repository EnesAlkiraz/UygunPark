import { z } from 'zod'
import { DOOR_CLEARANCES, VEHICLE_CLASSES } from '@/types'

export const PASSWORD_MIN_LENGTH = 8
const emailField = z.email('Geçerli bir e-posta gir.').trim().toLowerCase()
const passwordField = z.string().min(PASSWORD_MIN_LENGTH, 'Parola en az 8 karakter olmalı.')
const requiredCheck = (message: string) => z.boolean().refine((value) => value, { message })

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Parola gerekli.'),
})

export const registerSchema = z
  .object({
    email: emailField,
    password: passwordField,
    passwordConfirm: z.string().min(1, 'Parola tekrarı gerekli.'),
    consentAydinlatma: requiredCheck('Aydınlatma metnini onayla.'),
    consentKullanim: requiredCheck('Kullanım koşullarını onayla.'),
    declaredAdult: requiredCheck('18 yaşından büyük olduğunu onayla.'),
  })
  .refine((value) => value.password === value.passwordConfirm, {
    message: 'Parolalar eşleşmiyor.',
    path: ['passwordConfirm'],
  })

export const forgotPasswordSchema = z.object({
  email: emailField,
})

export const resetPasswordSchema = z
  .object({
    email: emailField.optional(),
    password: passwordField,
    passwordConfirm: z.string().min(1, 'Parola tekrarı gerekli.'),
  })
  .refine((value) => value.password === value.passwordConfirm, {
    message: 'Parolalar eşleşmiyor.',
    path: ['passwordConfirm'],
  })

export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Ad en az 2 karakter olmalı.')
    .max(40, 'Ad en fazla 40 karakter olmalı.'),
  vehicleClass: z.enum(VEHICLE_CLASSES, { error: 'Araç sınıfı seç.' }),
  doorClearance: z.enum(DOOR_CLEARANCES, { error: 'Kapı açma payı seç.' }),
  declaredAdult: requiredCheck('18 yaşından büyük olduğunu onayla.'),
})

export const deleteAccountSchema = z.object({
  confirm: z
    .string()
    .trim()
    .refine((value) => value === 'SIL', { message: 'Onay için SIL yaz.' }),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type ProfileInput = z.infer<typeof profileSchema>
