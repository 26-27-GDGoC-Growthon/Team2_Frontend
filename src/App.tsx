import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Welcome from './pages/Welcome'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import PublicOnlyRoute from './components/PublicOnlyRoute'
import OAuthCallback from './pages/OAuthCallback'
import AccountRecovery from './pages/AccountRecovery'

// 라우트가 실제로 열릴 때만 받아 오도록 분할. 초기 번들은 Welcome/Login/Signup/계정 복구/
// OAuth 콜백/레이아웃·가드까지만 담고, 나머지는 사용자가 해당 화면에 들어가는 순간 로드된다
const Dashboard = lazy(() => import('./pages/Dashboard'))
const StudySetup = lazy(() => import('./pages/StudySetup'))
const StudySession = lazy(() => import('./pages/StudySession'))
const StudyResult = lazy(() => import('./pages/StudyResult'))
const History = lazy(() => import('./pages/History'))
const SessionDetail = lazy(() => import('./pages/SessionDetail'))
const DeviceConnect = lazy(() => import('./pages/DeviceConnect'))
const Analytics = lazy(() => import('./pages/Analytics'))
const Settings = lazy(() => import('./pages/Settings'))
const ProgramRules = lazy(() => import('./pages/ProgramRules'))
const Guide = lazy(() => import('./pages/Guide'))
const SessionRecovery = lazy(() => import('./pages/SessionRecovery'))
const MyPage = lazy(() => import('./pages/MyPage'))
const ConnectHelper = lazy(() => import('./pages/ConnectHelper'))
const Download = lazy(() => import('./pages/Download'))
const ConsentSetup = lazy(() => import('./pages/ConsentSetup'))
const PhoneConnect = lazy(() => import('./pages/PhoneConnect'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p style={{ padding: 40 }}>불러오는 중…</p>}>
        <Routes>
          {/* 홈: 로그인 전/후 모두 공통 Layout 틀 안에서 보여 준다
              (비로그인은 Layout이 상단에 로고/로그인/회원가입 CTA를 띄우고,
               로그인한 경우 Welcome 내부에서 /dashboard로 자동 이동한다) */}
          <Route element={<Layout />}>
            <Route path="/" element={<Welcome />} />
          </Route>

          {/* 소셜 로그인(Google, 카카오)이 끝나고 서버가 돌려보내는 화면 */}
          <Route path="/oauth/callback" element={<OAuthCallback />} />

          {/* 휴대폰으로 접속해 QR을 스캔한 뒤 쓰는 전용 화면(로그인 없음, 기기 토큰으로만 동작) */}
          <Route path="/m" element={<PhoneConnect />} />

          {/* Helper 연결 승인은 로그인 여부와 상관없이 접근 가능해야 한다
              (비로그인 상태에서는 화면 내부에서 로그인으로 유도) */}
          <Route path="/connect-helper" element={<ConnectHelper />} />

          {/* Helper 다운로드도 로그인 없이 볼 수 있다 */}
          <Route path="/download" element={<Download />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/find-email" element={<AccountRecovery mode="email" />} />
            <Route path="/reset-password" element={<AccountRecovery mode="password" />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            {/* 소셜 가입 직후 한 번만 거치는 AI 판단 동의 화면 */}
            <Route path="/consent" element={<ConsentSetup />} />
            {/* 세션 복구 화면은 전체 화면 레이아웃이라 Layout 밖에 둔다 */}
            <Route path="/recover" element={<SessionRecovery />} />
            {/* 설정: 디자인에 상단바가 없어 사이드바만 쓰는 전체 화면(Layout 밖) */}
            <Route path="/settings" element={<Settings />} />
            <Route element={<Layout />}>
              <Route path="/devices" element={<DeviceConnect />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/history" element={<History />} />
              <Route path="/history/:sessionId" element={<SessionDetail />} />
              {/* 공부 세션 흐름 */}
              <Route path="/study/setup" element={<StudySetup />} />
              <Route path="/study/session/:sessionId" element={<StudySession />} />
              {/* 세션 종료 시 이쪽으로 리다이렉트 */}
              <Route path="/study/result/:sessionId" element={<StudyResult />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/program-rules" element={<ProgramRules />} />
              <Route path="/guide" element={<Guide />} />
              <Route path="/mypage" element={<MyPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
