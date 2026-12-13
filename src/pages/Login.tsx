import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import styles from './Login.module.css'

export default function Login() {
  // 로그인은 필드가 적어서 useReducer 없이 개별 useState로 유지.
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // 입력 검증과 서버 에러를 한 자리에 모아 보여 주기 위한 로컬 에러 메시지.
  const [error, setError] = useState<string | null>(null)

  function handleSubmit() {
    if (!email || !password) {
      setError('이메일과 비밀번호를 모두 입력해 주세요.')
      return
    }

    setError(null)
    console.log('login submit', { email })
  }

  return (
    <AuthLayout
      title="로그인"
      subtitle="등록한 이메일로 로그인해 주세요."
      footer={
        <>
          아직 계정이 없으신가요?{' '}
          <Link to="/signup" className={styles.inlineLink}>
            회원가입
          </Link>
        </>
      }
    >
      {/* noValidate: 브라우저 기본 대신 자체 에러 문구를 쓰기 위해 끔 */}
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault()
          handleSubmit()
        }}
        noValidate
      >
        <label className={styles.field}>
          <span className={styles.label}>이메일</span>
          <input
            className={styles.input}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>비밀번호</span>
          <input
            className={styles.input}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <button type="submit" className={styles.submit}>
          로그인
        </button>
      </form>
    </AuthLayout>
  )
}
