import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  findEmail,
  forgotPassword,
  getMailEnabled,
  resetPassword,
  resetPasswordWithToken,
} from '../api/auth'
import AuthLayout from '../components/AuthLayout'
import { AuthField, PasswordField } from '../components/AuthField'
import {
  PASSWORD_MAX as MAX,
  PASSWORD_MIN as MIN,
  authErrorMessage,
  validateEmail,
} from '../utils/authForm'
import styles from './auth.module.css'

// 로그인 전 계정 찾기: 이메일 찾기(닉네임) / 비밀번호 찾기(이메일 + 닉네임으로 새 비밀번호 설정)
// 서버에 메일 발송이 꺼져 있으면 이메일+닉네임 확인 방식, 켜져 있으면 링크를 메일로 보낸다
export default function AccountRecovery({ mode }: { mode: 'email' | 'password' }) {
  return (
    <AuthLayout
      title={mode === 'email' ? '이메일 찾기' : '비밀번호 찾기'}
      subtitle={
        mode === 'email'
          ? '가입할 때 쓴 이름으로 이메일을 찾아요.'
          : '가입한 계정을 확인한 뒤 새 비밀번호를 정해요.'
      }
      footer={
        <>
          <Link to="/login">로그인으로 돌아가기</Link>
        </>
      }
    >
      <nav className={styles.tabs} aria-label="계정 찾기">
        <Link
          to="/find-email"
          aria-current={mode === 'email' ? 'page' : undefined}
        >
          이메일 찾기
        </Link>
        <Link
          to="/reset-password"
          aria-current={mode === 'password' ? 'page' : undefined}
        >
          비밀번호 찾기
        </Link>
      </nav>
      {mode === 'email' ? <FindEmailForm /> : <PasswordRecovery />}
    </AuthLayout>
  )
}

function FindEmailForm() {
  const [nickname, setNickname] = useState('')
  const [emails, setEmails] = useState<string[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!nickname.trim()) return setError('이름을 입력해 주세요.')
    setLoading(true)
    setError(null)
    try {
      setEmails(await findEmail(nickname.trim()))
    } catch (err) {
      setError(authErrorMessage(err).text)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={(e) => void onSubmit(e)} noValidate>
      {error && (
        <p className={styles.alert} role="alert">
          {error}
        </p>
      )}
      {emails && emails.length > 0 && (
        <ul className={styles.result} aria-live="polite">
          {emails.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      {emails && emails.length === 0 && (
        <p className={styles.alert} role="alert">
          이 이름으로 가입한 이메일을 찾지 못했어요.
        </p>
      )}
      <AuthField
        label="이름"
        name="nickname"
        autoComplete="nickname"
        placeholder="가입할 때 정한 이름"
        maxLength={50}
        autoFocus
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
      />
      <button className={styles.submit} disabled={loading}>
        {loading && <span className={styles.spinner} aria-hidden="true" />}
        {loading ? '찾는 중…' : '이메일 찾기'}
      </button>
    </form>
  )
}

function ResetForm({ token }: { token?: string }) {
  const [email, setEmail] = useState('')
  const [nickname, setNickname] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const emailError = touched ? validateEmail(email) : null
  const nickError = touched && !nickname.trim() ? '이름을 입력해 주세요.' : null
  const pwError =
    touched && password.length < MIN
      ? `비밀번호는 ${MIN}자 이상이어야 해요.`
      : null
  const confirmError =
    touched && confirm !== password ? '비밀번호가 서로 달라요.' : null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (
      (!token && (validateEmail(email) || !nickname.trim())) ||
      password.length < MIN ||
      confirm !== password
    )
      return
    setLoading(true)
    setError(null)
    try {
      if (token) await resetPasswordWithToken(token, password)
      else await resetPassword(email.trim(), nickname.trim(), password)
      navigate('/login', { replace: true, state: { passwordReset: true } })
    } catch (err) {
      setError(authErrorMessage(err).text)
      setLoading(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={(e) => void onSubmit(e)} noValidate>
      {error && (
        <p className={styles.alert} role="alert">
          {error}
        </p>
      )}
      {!token && (
        <>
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
          />
          <AuthField
            label="이름"
            name="nickname"
            autoComplete="nickname"
            placeholder="가입할 때 정한 이름"
            maxLength={50}
            value={nickname}
            error={nickError}
            onChange={(e) => setNickname(e.target.value)}
          />
        </>
      )}
      <PasswordField
        label="새 비밀번호"
        name="new-password"
        autoComplete="new-password"
        maxLength={MAX}
        placeholder={`${MIN}자 이상`}
        value={password}
        error={pwError}
        onChange={(e) => setPassword(e.target.value)}
      />
      <PasswordField
        label="새 비밀번호 확인"
        name="confirm-password"
        autoComplete="new-password"
        maxLength={MAX}
        placeholder="한 번 더 입력"
        value={confirm}
        error={confirmError}
        onChange={(e) => setConfirm(e.target.value)}
      />
      <button className={styles.submit} disabled={loading}>
        {loading && <span className={styles.spinner} aria-hidden="true" />}
        {loading ? '바꾸는 중…' : '비밀번호 바꾸기'}
      </button>
    </form>
  )
}

// 메일 링크(?token=)로 들어오면 새 비밀번호 입력
// 아니면 메일이 켜진 서버는 이메일만, 꺼진 서버는 이메일+닉네임 확인
function PasswordRecovery() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [mail, setMail] = useState<boolean | null>(null)
  useEffect(() => {
    void getMailEnabled().then(setMail)
  }, [])
  if (token) return <ResetForm token={token} />
  if (mail === null) return null
  return mail ? <SendLinkForm /> : <ResetForm />
}

function SendLinkForm() {
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (validateEmail(email)) return
    setLoading(true)
    setError(null)
    try {
      await forgotPassword(email.trim())
      setSent(email.trim())
    } catch (err) {
      setError(authErrorMessage(err).text)
    } finally {
      setLoading(false)
    }
  }

  if (sent)
    return (
      <div className={styles.form}>
        <p className={styles.alert} role="status">
          <b>{sent}</b>로 재설정 링크를 보냈어요. 메일의 링크에서 새 비밀번호를
          정해 주세요. 메일이 보이지 않으면 스팸함도 확인해 주세요. 링크는 30분
          동안만 쓸 수 있어요.
        </p>
        <button
          type="button"
          className={styles.submit}
          onClick={() => setSent(null)}
        >
          다시 보내기
        </button>
      </div>
    )

  return (
    <form className={styles.form} onSubmit={(e) => void onSubmit(e)} noValidate>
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
        error={touched ? validateEmail(email) : null}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button className={styles.submit} disabled={loading}>
        {loading && <span className={styles.spinner} aria-hidden="true" />}
        {loading ? '보내는 중…' : '재설정 링크 보내기'}
      </button>
    </form>
  )
}
