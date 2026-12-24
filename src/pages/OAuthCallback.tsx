import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { exchangeOAuthCode } from '../api/auth'
import AuthLayout from '../components/AuthLayout'
import { useAuthStore } from '../stores/authStore'
import { useConsentStore } from '../stores/consentStore'
import { afterLoginPath } from '../utils/afterLogin'
import styles from './auth.module.css'

const ERROR_TEXT: Record<string, string> = {
  OAUTH_CANCELLED: '로그인을 취소했어요.',
  OAUTH_EMAIL_IN_USE:
    '이미 이메일로 가입된 계정이에요. 이메일과 비밀번호로 로그인해 주세요.',
  OAUTH_PROVIDER_DISABLED: '사용할 수 없는 로그인 방식이에요.',
}

// 소셜 로그인이 끝나고 서버가 돌려보내는 화면
// 쿼리스트링의 일회용 code를 토큰으로 바꿔 로그인하거나, 실패 이유를 보여 준다
// 소셜로 새로 가입한 계정은 AI 판단 동의 화면(/consent)을 한 번 거친다
export default function OAuthCallback() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const code = params.get('code')
  const err = params.get('error')
  const [error, setError] = useState<string | null>(
    err
      ? (ERROR_TEXT[err] ?? '소셜 로그인에 실패했어요. 다시 시도해 주세요.')
      : code
        ? null
        : '잘못된 접근이에요.',
  )
  // 코드는 한 번만 쓸 수 있으므로 개발 모드의 이중 실행에서도 한 번만 보낸다
  const sent = useRef(false)

  useEffect(() => {
    if (!code || err || sent.current) return
    sent.current = true
    exchangeOAuthCode(code)
      .then(async (t) => {
        setAuth(t)
        await useConsentStore.getState().load()
        navigate(
          useConsentStore.getState().pending ? '/consent' : afterLoginPath(),
          { replace: true },
        )
      })
      .catch(() =>
        setError('소셜 로그인에 실패했어요. 다시 시도해 주세요.'),
      )
  }, [code, err, navigate, setAuth])

  return (
    <AuthLayout
      title={error ? '로그인하지 못했어요' : '로그인하는 중…'}
      subtitle={
        error
          ? '다시 시도하거나 다른 방법으로 로그인해 주세요.'
          : '잠시만 기다려 주세요.'
      }
      footer={<Link to="/login">로그인 화면으로</Link>}
    >
      {error && (
        <p className={styles.alert} role="alert">
          {error}
        </p>
      )}
    </AuthLayout>
  )
}
