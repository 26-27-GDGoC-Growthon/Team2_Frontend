import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import AuthLayout from '../components/AuthLayout'
import styles from './Login.module.css'
import { login } from '../api/auth'
import { useAuthStore } from '../stores/authStore'
import type { ApiError } from '../types'

// 이전 PR에서 TODO만 남겨 두었던 handleSubmit을 실제 서버 호출로 교체했다.
// 성공하면 토큰을 스토어에 저장하고 대시보드로 이동.
// 실패하면 서버가 준 ApiError.message를 우선 보여 주고, 통신 자체가 안 되면 안내 문구로.
export default function Login() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  // 서버 왕복 동안 버튼을 잠가 중복 요청을 막는다.
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!email || !password) {
      setError('이메일과 비밀번호를 모두 입력해 주세요.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const res = await login({ email, password })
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
      title="로그인"
      subtitle="등록한 이메일로 로그인해 주세요."
      footer={
        <>
          아직 계정이 없으신가요?{' '}
          <Link to="/signup" className={styles.inlineLink}>회원가입</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting}
          />
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <button type="submit" className={styles.submit} disabled={submitting}>
          {submitting ? '로그인 중…' : '로그인'}
        </button>
      </form>
    </AuthLayout>
  )
}
