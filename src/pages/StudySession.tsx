import { useParams, Link } from 'react-router-dom'
import { useSessionStore } from '../stores/sessionStore'

// 공부 진행 화면 placeholder. 타이머+활동 리스트+휴식 버튼은 이후 구현 예정
// 지금은 "세션이 실제로 시작됐다"는 것만 눈으로 확인할 수 있게 최소 정보만 보여 준다.
export default function StudySession() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const session = useSessionStore((s) => s.session)

  return (
    <div style={{ padding: 40 }}>
      <h1>공부 진행 중</h1>
      <p>세션 ID: {sessionId}</p>
      {session && (
        <p>
          목표: <strong>{session.goal}</strong> · 유형: {session.studyType}
        </p>
      )}
      <p style={{ marginTop: 24 }}>
        <Link to="/dashboard">← 대시보드로</Link>
      </p>
    </div>
  )
}
