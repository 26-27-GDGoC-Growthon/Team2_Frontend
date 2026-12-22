import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import AuthLayout from '../components/AuthLayout'
import styles from './Signup.module.css'
import { signup } from '../api/auth'
import { useAuthStore } from '../stores/authStore'
import type { ApiError } from '../types'

// 로그인과 같은 구조. 회원가입 성공 시 즉시 로그인 상태가 되어 대시보드로 보낸다
// (서버가 가입 응답에 TokenResponse를 함께 돌려주는 전제).
export default function Signup() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!nickname || !email || !password) {
      setError('모든 항목을 입력해 주세요.')
      return
    }
    if (password.length < 8) {
      setError('비밀번호는 8자 이상이어야 해요.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const res = await signup({ nickname, email, password })
      setAuth(res)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      if (axios.isAxiosError<ApiError>(err) && err.response?.data?.message) {
        setError(err.response.data.message)
      } else {
        setError('서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.')
      }
    } finally {
      setSubmitting(false)
    }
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
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <label className={styles.field}>
          <span className={styles.label}>닉네임</span>
          <input
            className={styles.input}
            type="text"
            autoComplete="nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="공과사"
            disabled={submitting}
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
            disabled={submitting}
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
            disabled={submitting}
          />
          <span className={styles.hint}>8자 이상</span>
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <button type="submit" className={styles.submit} disabled={submitting}>
          {submitting ? '가입 중…' : '가입하고 시작하기'}
        </button>
      </form>
    </AuthLayout>
  )
}
