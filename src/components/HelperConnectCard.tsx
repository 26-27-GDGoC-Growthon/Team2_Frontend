import { Link } from 'react-router-dom'
import { useDevicePairing } from '../hooks/useDevicePairing'
import { isPhonePlatform } from '../types'
import { formatCountdown } from '../utils/format'
import styles from './HelperConnectCard.module.css'

// 다운로드 화면의 "연결 코드" 카드
// Helper를 설치한 뒤 여기서 코드를 만들어 Helper 창에 입력한다
// 로그인하지 않았으면 로그인 링크만 보여 준다
export default function HelperConnectCard({
  loggedIn,
}: {
  loggedIn: boolean
}) {
  return (
    <section className={styles.card} aria-label="Helper 연결">
      <header className={styles.head}>
        <span className={styles.step}>코드로 연결</span>
        <h2>Helper 연결 코드</h2>
      </header>
      {loggedIn ? (
        <Body />
      ) : (
        <div className={styles.row}>
          <Link to="/login" className={`${styles.btn} ${styles.primary}`}>
            로그인하고 코드 만들기
          </Link>
        </div>
      )}
    </section>
  )
}

function Body() {
  const h = useDevicePairing('DESKTOP')
  const helpers = (h.devices ?? []).filter((d) => !isPhonePlatform(d.platform))
  const connected = helpers.find((d) => d.status === 'CONNECTED')

  if (connected) {
    return (
      <div className={styles.row}>
        <div className={styles.state}>
          <span className={styles.dot} aria-hidden="true" />
          <b>연결 완료</b> · {connected.deviceName}
        </div>
        <Link to="/study/setup" className={`${styles.btn} ${styles.primary}`}>
          공부 시작하러 가기
        </Link>
      </div>
    )
  }
  if (h.pairing && h.active) {
    return (
      <>
        <div className={styles.codeBox}>
          <div className={styles.code} aria-live="polite">
            {h.pairing.code}
          </div>
          <div className={styles.meta}>
            남은 시간 <b>{formatCountdown(h.remaining)}</b>
          </div>
        </div>
        <div className={styles.row}>
          <button
            type="button"
            className={`${styles.btn} ${styles.primary}`}
            onClick={() => void h.copy()}
          >
            {h.copied ? '복사했어요' : '코드 복사'}
          </button>
          <button
            type="button"
            className={styles.btn}
            disabled={h.busy}
            onClick={() => void h.makeCode()}
          >
            새 코드 만들기
          </button>
        </div>
        {h.message && <div className={styles.msg}>{h.message}</div>}
      </>
    )
  }
  return (
    <>
      <div className={styles.row}>
        <button
          type="button"
          className={`${styles.btn} ${styles.primary}`}
          disabled={h.busy}
          onClick={() => void h.makeCode()}
        >
          연결 코드 만들기
        </button>
      </div>
      {h.message && <div className={styles.msg}>{h.message}</div>}
    </>
  )
}
