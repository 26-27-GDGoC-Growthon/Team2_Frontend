import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

// 로그인 안 한 사용자 전용(로그인+회원가입 화면).
// 이미 로그인된 상태로 들어오면 대시보드로 돌려보낸다.
export default function PublicOnlyRoute() {
  const loggedIn = useAuthStore((s) => !!s.accessToken)
  if (loggedIn) return <Navigate to="/dashboard" replace />
  return <Outlet />
}
