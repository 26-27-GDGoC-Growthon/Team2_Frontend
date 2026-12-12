import { Link } from 'react-router-dom'

// 로그인 페이지 자리. 실제 폼(이메일,비밀번호,소셜 로그인)은 이후 구현함
// 라우트가 먼저 잡혀 있어야 Welcome의 "로그인" 버튼이 404로 이동하지 않음.
export default function Login() {
  return (
    <div style={{ padding: 40 }}>
      <h1>로그인</h1>
      <p>준비 중이에요.</p>
      <Link to="/">홈으로</Link>
    </div>
  )
}
