import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Welcome from './pages/Welcome'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Dashboard from './pages/Dashboard'
// 공부 세션 흐름의 두 화면. Setup은 시작 입력, Session은 진행 화면(현재 placeholder).
import StudySetup from './pages/StudySetup'
import StudySession from './pages/StudySession'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import PublicOnlyRoute from './components/PublicOnlyRoute'
import StudyResult from './pages/StudyResult'
import History from './pages/History'
import SessionDetail from './pages/SessionDetail'
import DeviceConnect from './pages/DeviceConnect'
import Analytics from './pages/Analytics'
import Settings from './pages/Settings'
import ProgramRules from './pages/ProgramRules'
import Guide from './pages/Guide'
import SessionRecovery from './pages/SessionRecovery'
import MyPage from './pages/MyPage'
import ConnectHelper from './pages/ConnectHelper'
import Download from './pages/Download'
import OAuthCallback from './pages/OAuthCallback'
import ConsentSetup from './pages/ConsentSetup'
import AccountRecovery from './pages/AccountRecovery'
import PhoneConnect from './pages/PhoneConnect'
export default function App() {
  return (
    <BrowserRouter>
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
            {/* 공부 세션 흐름 추가 */}
            <Route path="/study/setup" element={<StudySetup />} />
            <Route path="/study/session/:sessionId" element={<StudySession />} />
            {/* 세션 종료 시 이쪽으로 리다이렉트. 실제 결과 화면은  2.8. */}
            <Route path="/study/result/:sessionId" element={<StudyResult />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/program-rules" element={<ProgramRules />} />
            <Route path="/guide" element={<Guide />} />
            <Route path="/mypage" element={<MyPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
