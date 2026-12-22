import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Welcome from './pages/Welcome'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Dashboard from './pages/Dashboard'
// 공통 틀과 보호 라우트를 끼워 넣어, 로그인 전후 화면이 섞이지 않게 하는 역할.
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import PublicOnlyRoute from './components/PublicOnlyRoute'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 누구나 접근 가능 */}
        <Route path="/" element={<Welcome />} />

        {/* 로그인/회원가입: 비로그인 상태에서만. 로그인 돼 있으면 대시보드로 보냄 */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        </Route>

        {/* 로그인 필수 구간. 공통 Layout(사이드바)이 감싼다 */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
