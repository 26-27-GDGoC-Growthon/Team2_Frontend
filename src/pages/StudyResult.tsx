import { useParams, Link } from 'react-router-dom'

// 공부 결과 화면 placeholder. 통계+딴짓 이유 입력은 Step 2.8에서 붙인다.
// 지금은 종료 흐름이 끝났다는 것만 확인할 수 있게 둔다.
export default function StudyResult() {
  const { sessionId } = useParams<{ sessionId: string }>()
  return (
    <div style={{ padding: 40 }}>
      <h1>공부 결과</h1>
      <p>세션 ID: {sessionId}</p>
      <p>수고하셨어요! 자세한 결과 화면은 다음 PR에서.</p>
      <p style={{ marginTop: 24 }}>
        <Link to="/dashboard">← 대시보드로</Link>
      </p>
    </div>
  )
}
