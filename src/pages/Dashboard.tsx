import { Link } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

// 로그인 뒤 가는 임시 화면. 실제 사이드바+카드 구성은 Step 2.5에서 공통 Layout과 함께 채운다.
// 지금은 로그인 흐름이 끝났음을 눈으로 확인할 수 있게 사용자 정보와 로그아웃 버튼만 둔다.
export default function Dashboard() {
  const user = useAuthStore((s) => s.user)
  const clear = useAuthStore((s) => s.clear)

  return (
    <div style={{ padding: 40 }}>
      <h1>대시보드</h1>
      <p>{user?.nickname ?? '손님'}님, 반가워요.</p>
      <button type="button" onClick={clear} style={{ marginTop: 16 }}>
        로그아웃
      </button>
      <p style={{ marginTop: 24 }}>
        <Link to="/">← 홈으로</Link>
      </p>
    </div>
  )
}
