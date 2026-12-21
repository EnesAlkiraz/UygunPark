const TECHNICAL =
  /pgrst|postgres|sqlstate|jwt|permission denied|row-level|violates|relation |column |function |schema cache|22p02|42501|42883|invalid input|failed to fetch|network/i

const PASS_THROUGH =
  /kilitlendi|süresi doldu|kilitleyemezsin|aktif bir yolculuk|jeton|konum|fotoğraf|ilan|varış|park|iptal|bildirim|çevrimdışı|oturum|e-posta|parola|yaklaş|doğruluk/i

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
    return 'Çok fazla deneme. Biraz bekle.'
  }
  if (/oturum/i.test(raw)) {
    return 'Oturum gerekli. Yeniden giriş yap.'
  }
  if (/spot_locked/i.test(raw)) {
    return 'Bu yer az önce başka bir sürücü tarafından kilitlendi'
  }
  if (/spot_expired/i.test(raw)) {
    return 'İlanın süresi doldu'
  }
  if (/spot_own/i.test(raw)) {
    return 'Kendi ilanını kilitleyemezsin'
  }
  if (raw && !TECHNICAL.test(raw) && !/[{[]/.test(raw) && (PASS_THROUGH.test(raw) || raw.length <= 160)) {
    return raw
  }
  return 'İşlem başarısız. Daha sonra dene.'
}
