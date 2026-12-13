import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import styles from './Signup.module.css'


export default function Signup() {
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit() {
  if (!nickname || !email || !password) {
    setError('모든 항목을 입력해 주세요.')
    return
  }

  if (password.length < 8) {
    setError('비밀번호는 8자 이상이어야 해요.')
    return
  }

  setError(null)
  console.log('signup submit', { nickname, email })
}

  return (
    <AuthLayout
      title="회원가입"
      subtitle="몇 가지만 입력하면 바로 시작할 수 있어요."
      footer={
        <>
          이미 계정이 있으신가요?{' '}
          <Link to="/login" className={styles.inlineLink}>로그인</Link>
        </>
      }
    >
      <form
  className={styles.form}
  onSubmit={(e) => {
    e.preventDefault()
    handleSubmit()
  }}
  noValidate
>
        <label className={styles.field}>
          <span className={styles.label}>닉네임</span>
          <input
            className={styles.input}
            type="text"
            autoComplete="nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="공과사"
          />
        </label>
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
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {/* 힌트는 에러와 별도로 항상 노출(입력 전부터 규칙을 알 수 있게함) */}
          <span className={styles.hint}>8자 이상</span>
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <button type="submit" className={styles.submit}>
          가입하고 시작하기
        </button>
      </form>
    </AuthLayout>
  )
}
