import { Link } from 'react-router-dom'

// 회원가입 페이지 자리. 폼은 로그인과 함께 인증 구현때 처리함.
export default function Signup() {
  return (
    <div style={{ padding: 40 }}>
      <h1>회원가입</h1>
      <p>준비 중이에요.</p>
      <Link to="/">홈으로</Link>
    </div>
  )
}
