import { Navigate, useNavigate } from 'react-router-dom'
import { ProfileForm } from '@/features/profile/ProfileForm'
import { isProfileComplete } from '@/features/profile/vehicle'
import { Screen } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'

export function OnboardingPage() {
  const { profile, saveProfile } = useAuth()
  const navigate = useNavigate()

  if (profile && isProfileComplete(profile)) {
    return <Navigate to="/profil" replace />
  }

  return (
    <Screen title="Profilini oluştur">
      <p className="text-sm text-muted">İlk girişte görünen ad, araç sınıfı ve kapı payı gerekir.</p>
      <ProfileForm
        profile={profile}
        submitLabel="Profili kaydet"
        onSave={async (draft) => {
          await saveProfile(draft)
          navigate('/profil', { replace: true })
        }}
      />
    </Screen>
  )
}
