import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Welcome from './pages/Welcome'
import Login from './pages/Login'
import Signup from './pages/Signup'

// 앱 진입점. 라우팅만 담당하고 실제 화면은 각 pages/가 맡는다.
// 로그인 가드,사이드바 같은 공통 틀은 이후 구현 예정.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 랜딩: 로그인 전에도 누구나 볼 수 있게끔 처리함 */}
        <Route path="/" element={<Welcome />} />

        {/* 인증 관련. 지금은 자리만 잡아 두고 폼은 추후 추가 */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* 매칭 안 되는 경로는 홈으로 redirect.(404 페이지는 나중에) */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
