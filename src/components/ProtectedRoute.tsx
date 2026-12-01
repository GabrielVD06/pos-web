import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

export function ProtectedRoute() {
  const token = useAuthStore((s) => s.token)
  const location = useLocation()

  if (!token) {
    const returnPath = `${location.pathname}${location.search}`
    const params = new URLSearchParams()
    if (returnPath && returnPath !== '/' && returnPath !== '/login') {
      params.set('returnUrl', returnPath)
    }
    const qs = params.toString()
    return <Navigate to={qs ? `/login?${qs}` : '/login'} replace />
  }

  return <Outlet />
}
