import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequireAdmin } from '@/features/admin/RequireAdmin'

const HomePage = lazy(async () => ({ default: (await import('@/features/home/HomePage')).HomePage }))
const LoginPage = lazy(async () => ({ default: (await import('@/features/auth/LoginPage')).LoginPage }))
const RegisterPage = lazy(async () => ({ default: (await import('@/features/auth/RegisterPage')).RegisterPage }))
const ForgotPasswordPage = lazy(async () => ({
  default: (await import('@/features/auth/ForgotPasswordPage')).ForgotPasswordPage,
}))
const ResetPasswordPage = lazy(async () => ({
  default: (await import('@/features/auth/ResetPasswordPage')).ResetPasswordPage,
}))
const VerifyEmailPage = lazy(async () => ({
  default: (await import('@/features/auth/VerifyEmailPage')).VerifyEmailPage,
}))
const AuthCallbackPage = lazy(async () => ({
  default: (await import('@/features/auth/AuthCallbackPage')).AuthCallbackPage,
}))
const ProfilePage = lazy(async () => ({ default: (await import('@/features/profile/ProfilePage')).ProfilePage }))
const OnboardingPage = lazy(async () => ({
  default: (await import('@/features/profile/OnboardingPage')).OnboardingPage,
}))
const SharePage = lazy(async () => ({ default: (await import('@/features/spots/SharePage')).SharePage }))
const SearchPage = lazy(async () => ({ default: (await import('@/features/spots/SearchPage')).SearchPage }))
const SpotDetailPage = lazy(async () => ({
  default: (await import('@/features/spots/SpotDetailPage')).SpotDetailPage,
}))
const RewardsPage = lazy(async () => ({
  default: (await import('@/features/rewards/RewardsPage')).RewardsPage,
}))
const AdminPage = lazy(async () => ({
  default: (await import('@/features/admin/AdminPage')).AdminPage,
}))
const NotFoundPage = lazy(async () => ({
  default: (await import('@/app/NotFoundPage')).NotFoundPage,
}))

function Pending() {
  return (
    <p className="px-6 py-8 text-muted" role="status">
      Yükleniyor…
    </p>
  )
}

const router = createBrowserRouter([
  {
    element: (
      <Suspense fallback={<Pending />}>
        <AppShell />
      </Suspense>
    ),
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/giris', element: <LoginPage /> },
      { path: '/kayit', element: <RegisterPage /> },
      { path: '/parola-unuttum', element: <ForgotPasswordPage /> },
      { path: '/parola-yenile', element: <ResetPasswordPage /> },
      { path: '/eposta-dogrula', element: <VerifyEmailPage /> },
      { path: '/auth/geri', element: <AuthCallbackPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/profil', element: <ProfilePage /> },
          { path: '/profil/olustur', element: <OnboardingPage /> },
          { path: '/harita', element: <SearchPage /> },
          { path: '/ilan/:spotId', element: <SpotDetailPage /> },
          { path: '/paylas', element: <SharePage /> },
          { path: '/oduller', element: <RewardsPage /> },
          {
            element: <RequireAdmin />,
            children: [{ path: '/yonetim', element: <AdminPage /> }],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
