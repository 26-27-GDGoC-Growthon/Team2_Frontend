import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import {
  approveDeviceLink,
  denyDeviceLink,
  getDeviceLink,
  type DeviceLinkInfo,
} from '../api/deviceLinks'
import AuthLayout from '../components/AuthLayout'
import { useAuthStore } from '../stores/authStore'
import { clearAfterLogin, rememberAfterLogin } from '../utils/afterLogin'
import styles from './auth.module.css'
import link from './ConnectHelper.module.css'

const PLATFORM: Record<string, string> = { MACOS: 'macOS', WINDOWS: 'Windows' }

type View =
  | { s: 'loading' }
  | { s: 'info'; info: DeviceLinkInfo }
  | { s: 'done'; approved: boolean }
  | { s: 'gone' }
  | { s: 'error'; message: string }

// Helper 연결 승인(코드 입력 없이 연결)
// Helper 창에 보이는 4글자 확인 코드와 같은지 보고 "연결"을 누른다
// 확인 코드는 남이 보낸 링크로 모르는 기기를 내 계정에 연결하는 것을 막는다
export default function ConnectHelper() {
  const [params] = useSearchParams()
  const rid = params.get('r') ?? ''
  const loggedIn = useAuthStore((s) => !!s.accessToken)
  const nickname = useAuthStore((s) => s.user?.nickname)
  const [view, setView] = useState<View>({ s: 'loading' })
  const [busy, setBusy] = useState(false)
  const validId = /^[A-Za-z0-9_-]{8,64}$/.test(rid)

  useEffect(() => {
    if (!validId) return
    if (!loggedIn) {
      rememberAfterLogin(`/connect-helper?r=${rid}`)
      return
    }
    clearAfterLogin()
    let alive = true
    getDeviceLink(rid)
      .then((info) => {
        if (!alive) return
        setView(
          info.status === 'PENDING'
            ? { s: 'info', info }
            : info.status === 'APPROVED'
              ? { s: 'done', approved: true }
              : { s: 'gone' },
        )
      })
      .catch(() => alive && setView({ s: 'gone' }))
    return () => {
      alive = false
    }
  }, [loggedIn, rid, validId])

  async function decide(approve: boolean) {
    setBusy(true)
    try {
      await (approve ? approveDeviceLink(rid) : denyDeviceLink(rid))
      setView({ s: 'done', approved: approve })
    } catch (e) {
      setView({ s: 'error', message: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const footer = <Link to="/">홈으로</Link>

  if (!validId)
    return (
      <AuthLayout
        title="연결 요청을 찾을 수 없어요"
        subtitle="Helper에서 '웹에서 연결하기'를 다시 눌러 주세요."
        footer={footer}
      >
        <></>
      </AuthLayout>
    )

  if (!loggedIn)
    return (
      <AuthLayout
        title="Helper 연결"
        subtitle="연결을 승인하려면 먼저 로그인해 주세요."
        footer={footer}
      >
        <div className={link.actions}>
          <Link to="/login" className={`${styles.submit} ${link.linkBtn}`}>
            로그인
          </Link>
          <Link to="/signup" className={`${link.ghost}`}>
            회원가입
          </Link>
        </div>
      </AuthLayout>
    )

  if (view.s === 'loading')
    return (
      <AuthLayout
        title="Helper 연결"
        subtitle="연결 요청을 확인하는 중이에요."
        footer={footer}
      >
        <></>
      </AuthLayout>
    )

  if (view.s === 'gone')
    return (
      <AuthLayout
        title="만료된 요청이에요"
        subtitle="Helper에서 '웹에서 연결하기'를 다시 눌러 주세요."
        footer={footer}
      >
        <></>
      </AuthLayout>
    )

  if (view.s === 'done')
    return (
      <AuthLayout
        title={view.approved ? '연결되었어요' : '연결을 거절했어요'}
        subtitle={
          view.approved
            ? 'Helper 창으로 돌아가면 자동으로 연결돼요. 이 창은 닫아도 돼요.'
            : '이 기기는 계정에 연결되지 않았어요.'
        }
        footer={footer}
      >
        {view.approved && (
          <div className={link.check} aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="32"
              height="32"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </div>
        )}
      </AuthLayout>
    )

  if (view.s === 'error')
    return (
      <AuthLayout
        title="연결하지 못했어요"
        subtitle={view.message}
        footer={footer}
      >
        <></>
      </AuthLayout>
    )

  const { info } = view
  return (
    <AuthLayout
      title="이 기기를 연결할까요?"
      subtitle={`${nickname ? `${nickname}님의 ` : ''}계정에 Helper를 연결해요.`}
      footer={footer}
    >
      <div className={link.device}>
        <div className={link.deviceName}>{info.deviceName}</div>
        <div className={link.deviceMeta}>
          {PLATFORM[info.platform] ?? info.platform} Helper
        </div>
      </div>
      <div className={link.codeBox}>
        <div className={link.codeLabel}>확인 코드</div>
        <div className={link.code}>{info.confirmCode}</div>
        <div className={link.codeHint}>
          Helper 창에 같은 코드가 보일 때만 연결하세요
        </div>
      </div>
      <div className={link.actions}>
        <button
          className={styles.submit}
          disabled={busy}
          onClick={() => void decide(true)}
        >
          {busy ? '연결하는 중…' : '연결'}
        </button>
        <button
          type="button"
          className={link.ghost}
          disabled={busy}
          onClick={() => void decide(false)}
        >
          거절
        </button>
      </div>
    </AuthLayout>
  )
}
