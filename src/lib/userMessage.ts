export function toUserMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : ''
  if (/invalid login|invalid credentials|email or password/i.test(raw)) {
    return 'E-posta veya parola hatalı.'
  }
  if (/already registered|already been registered|user already/i.test(raw)) {
    return 'Bu e-posta zaten kayıtlı.'
  }
  if (/email not confirmed|not verified/i.test(raw)) {
    return 'Önce e-posta adresini doğrula.'
  }
  if (/rate|too many|istek sınırı/i.test(raw)) {
    return 'Çok fazla deneme. Biraz bekleyin.'
  }
  if (/oturum/i.test(raw)) {
    return 'Oturum gerekli. Yeniden giriş yapın.'
  }
  return 'İşlem başarısız. Daha sonra deneyin.'
}
