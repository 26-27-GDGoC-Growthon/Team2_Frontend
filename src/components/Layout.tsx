import { Link, Outlet } from 'react-router-dom'
import AccountBar from './AccountBar'
import Brand from './Brand'
import Sidebar from './Sidebar'
import { useAuthStore } from '../stores/authStore'
import styles from './Layout.module.css'

// 로그인 후 공통 화면 틀. 좌측 고정 사이드바 + 우측 콘텐츠
// 비로그인 상태로도 들어올 수 있고(공용 Layout), 그 때는 사이드바 없이 상단 로고/로그인/회원가입만 보여 준다
export default function Layout() {
  const loggedIn = useAuthStore((s) => !!s.accessToken)
  const today = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  return (
    <div className={styles.shell}>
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
