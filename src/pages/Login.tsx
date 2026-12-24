import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { login } from '../api/auth'
import { AuthField, PasswordField } from '../components/AuthField'
import AuthLayout from '../components/AuthLayout'
import SocialLogin from '../components/SocialLogin'
import { useAuthStore } from '../stores/authStore'
import { afterLoginPath } from '../utils/afterLogin'
import { authErrorMessage, validateEmail } from '../utils/authForm'
import styles from './auth.module.css'

// 로그인 화면. 성공하면 setAuth로 토큰을 저장하고 홈으로 돌려보낸다
// 비밀번호 재설정 뒤 돌아오면 안내 문구를 한 번 띄운다
export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState({ email: false, password: false })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const setAuth = useAuthStore((s) => s.setAuth)
  const navigate = useNavigate()
  const passwordReset =
    (useLocation().state as { passwordReset?: boolean } | null)
      ?.passwordReset === true
  // 로그인하면 서비스 설명을 볼 수 있도록 홈으로 간다
  const from = afterLoginPath()
  const formRef = useRef<HTMLFormElement>(null)

  const emailError = touched.email ? validateEmail(email) : null
  const passwordError =
    touched.password && !password ? '비밀번호를 입력해 주세요.' : null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched({ email: true, password: true })
    if (validateEmail(email) || !password) {
      // 첫 번째 잘못된 칸으로 초점을 옮긴다
      formRef.current
        ?.querySelector<HTMLInputElement>(
          validateEmail(email)
            ? 'input[type=email]'
            : 'input[autocomplete=current-password]',
        )
        ?.focus()
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await login({ email: email.trim(), password })
      setAuth(res)
      navigate(from, { replace: true })
    } catch (err) {
      setError(authErrorMessage(err).text)
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="다시 만나서 반가워요"
      subtitle="로그인하고 공부 기록을 이어서 확인하세요."
      footer={
        <>
          <p className={styles.footLine}>
            아직 계정이 없나요? <Link to="/signup">회원가입</Link>
          </p>
          <div className={styles.footLinks}>
            <Link to="/find-email">이메일 찾기</Link>
            <span aria-hidden="true" />
            <Link to="/reset-password">비밀번호 찾기</Link>
          </div>
        </>
      }
    >
      <form
        ref={formRef}
        className={styles.form}
        onSubmit={(e) => void onSubmit(e)}
        noValidate
      >
        {passwordReset && !error && (
          <p className={styles.alert} role="status">
            비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.
          </p>
        )}
        {error && (
          <p className={styles.alert} role="alert">
            {error}
          </p>
        )}
        <AuthField
          label="이메일"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="name@example.com"
          autoFocus
          value={email}
          error={emailError}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, email: true }))}
        />
        <PasswordField
          label="비밀번호"
          name="password"
          autoComplete="current-password"
          placeholder="비밀번호"
          value={password}
          error={passwordError}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        />
        <button className={styles.submit} disabled={loading}>
          {loading && <span className={styles.spinner} aria-hidden="true" />}
          {loading ? '로그인하는 중…' : '로그인'}
        </button>
      </form>
      <SocialLogin />
    </AuthLayout>
  )
}
