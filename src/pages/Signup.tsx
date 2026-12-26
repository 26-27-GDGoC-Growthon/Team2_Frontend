import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { signup, updateAiConsent } from '../api/auth'
import AiConsentFields from '../components/AiConsentFields'
import { AuthField, PasswordField } from '../components/AuthField'
import AuthLayout from '../components/AuthLayout'
import { useAuthStore } from '../stores/authStore'
import { afterLoginPath } from '../utils/afterLogin'
import {
  PASSWORD_MAX as MAX,
  PASSWORD_MIN as MIN,
  authErrorMessage,
  validateEmail,
} from '../utils/authForm'
import styles from './auth.module.css'

// 회원가입 화면
// Team2 백엔드 signup은 {email, password, nickname} 3필드만 받아 TokenResponse를 돌려준다
// AI 판단 동의(programConsent)는 가입 성공 뒤 updateAiConsent로 반영한다
// 페이지 제목 판단(contentConsent)은 백엔드 B 단계에서 추가될 예정이라 지금은 UI에만 둔다
export default function Signup() {
  const [email, setEmail] = useState('')
  const [nickname, setNickname] = useState('')
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState({
    email: false,
    nickname: false,
    password: false,
  })
  const [error, setError] = useState<{ text: string; code?: string } | null>(
    null,
  )
  const [loading, setLoading] = useState(false)
  const [programConsent, setProgramConsent] = useState(false)
  const [contentConsent, setContentConsent] = useState(false)
  const setAuth = useAuthStore((s) => s.setAuth)
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)

  const emailError = touched.email ? validateEmail(email) : null
  const nicknameError =
    touched.nickname && !nickname.trim() ? '이름을 입력해 주세요.' : null
  const longEnough = password.length >= MIN
  const passwordError =
    touched.password && !longEnough
      ? `비밀번호는 ${MIN}자 이상이어야 해요.`
      : null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched({ email: true, nickname: true, password: true })
    const bad = validateEmail(email)
      ? 'input[type=email]'
      : !nickname.trim()
        ? 'input[name=nickname]'
        : !longEnough
          ? 'input[autocomplete=new-password]'
          : null
    if (bad)
      return formRef.current?.querySelector<HTMLInputElement>(bad)?.focus()
    setLoading(true)
    setError(null)
    try {
      const res = await signup({
        email: email.trim(),
        password,
        nickname: nickname.trim(),
      })
      setAuth(res)
      // 가입 성공 뒤 동의 반영. 실패해도 가입 자체는 성공이므로 홈 이동은 그대로
      if (programConsent) {
        await updateAiConsent(true).catch(() => undefined)
      }
      navigate(afterLoginPath(), { replace: true })
    } catch (err) {
      setError(authErrorMessage(err))
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="공부 기록을 시작해요"
      subtitle="1분이면 가입할 수 있어요. 가입 후 바로 공부를 시작해 보세요."
      footer={
        <>
          이미 계정이 있나요? <Link to="/login">로그인</Link>
        </>
      }
    >
      <form
        ref={formRef}
        className={styles.form}
        onSubmit={(e) => void onSubmit(e)}
        noValidate
      >
        {error && (
          <p className={styles.alert} role="alert">
            {error.text}{' '}
            {error.code === 'EMAIL_ALREADY_EXISTS' && (
              <Link to="/login">로그인하러 가기</Link>
            )}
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
        <AuthField
          label="이름"
          name="nickname"
          autoComplete="nickname"
          maxLength={50}
          placeholder="화면에 표시될 이름"
          value={nickname}
          error={nicknameError}
          onChange={(e) => setNickname(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, nickname: true }))}
        />
        <PasswordField
          label="비밀번호"
          name="password"
          autoComplete="new-password"
          maxLength={MAX}
          placeholder={`${MIN}자 이상`}
          value={password}
          error={passwordError}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        />
        <ul className={styles.rules} aria-label="비밀번호 조건">
          <li className={longEnough ? styles.ok : ''}>
            {MIN}자 이상
            <span className="sr-only">{longEnough ? ' (충족)' : ''}</span>
          </li>
        </ul>
        <AiConsentFields
          program={programConsent}
          content={contentConsent}
          onProgram={setProgramConsent}
          onContent={setContentConsent}
        />
        <button
          className={styles.submit}
          disabled={loading}
          style={{ marginTop: 24 }}
        >
          {loading && <span className={styles.spinner} aria-hidden="true" />}
          {loading ? '가입하는 중…' : '가입하기'}
        </button>
      </form>
    </AuthLayout>
  )
}
