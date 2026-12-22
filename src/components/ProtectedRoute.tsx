import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

// 로그인한 사용자만 들어올 수 있는 영역.
// 미로그인이면 /login으로 보내되, 원래 가려던 경로를 state.from에 담아 두어
// 로그인 뒤 그 자리로 돌아올 수 있게 한다(현재는 사용 안 하지만 소셜 로그인 때 쓸 자리)
export default function ProtectedRoute() {
  const loggedIn = useAuthStore((s) => !!s.accessToken)
  const location = useLocation()
  if (!loggedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <Outlet />
}
