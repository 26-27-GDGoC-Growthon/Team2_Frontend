import { Link, Outlet } from 'react-router-dom'
import AccountBar from './AccountBar'
import Brand from './Brand'
import Sidebar from './Sidebar'
import ConnectedCheck from './ConnectedCheck'
import { useAuthStore } from '../stores/authStore'
import { useRemoteSessionStart } from '../hooks/useRemoteSessionStart'
import flashStyles from './PhoneQrDialog.module.css'
import styles from './Layout.module.css'

// 로그인 후 공통 화면 틀. 좌측 고정 사이드바 + 우측 콘텐츠
// 비로그인 상태로도 들어올 수 있고(공용 Layout), 그 때는 사이드바 없이 상단 로고/로그인/회원가입만 보여 준다
export default function Layout() {
  const loggedIn = useAuthStore((s) => !!s.accessToken)
  // 휴대폰에서 공부가 시작되면 노트북 화면도 세션 페이지로 자동 이동한다
  const startingId = useRemoteSessionStart(loggedIn)
  const today = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  return (
    <div className={styles.shell}>
      {startingId !== null && (
        <div className={flashStyles.flashFull}>
          <ConnectedCheck title="공부를 시작하였습니다." />
        </div>
      )}
      {loggedIn && <Sidebar />}
      <div className={loggedIn ? styles.content : styles.contentGuest}>
        <div className={loggedIn ? styles.topbar : styles.topbarGuest}>
          {loggedIn ? <span className={styles.date}>{today}</span> : <Brand />}
          {loggedIn ? (
            <AccountBar />
          ) : (
            <div className={styles.guest}>
              <Link to="/login" className={styles.guestLink}>
                로그인
              </Link>
              <Link to="/signup" className={styles.guestBtn}>
                회원가입
              </Link>
            </div>
          )}
        </div>
        <main className={loggedIn ? styles.page : styles.pageGuest}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
