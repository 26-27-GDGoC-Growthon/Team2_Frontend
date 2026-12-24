import { NavLink, useNavigate } from 'react-router-dom'
import styles from './Sidebar.module.css'
import { useAuthStore } from '../stores/authStore'

// 이전 PR에서는 MENU에 대시보드만 있었다. 공부 시작 페이지가 생겼으므로 메뉴를 하나 구현.
// 이전 PR에서는 MENU에 대시보드만 있었다. 공부 시작 페이지가 생겼으니 메뉴를 하나 연다.
const MENU = [
  { to: '/dashboard', label: '대시보드' },
  { to: '/study/setup', label: '공부 시작' },
  { to: '/history',  label: '공부 기록' },
  // { to: '/settings', label: '설정' },        Step 2.12에서 열기
  // { label: '통계', to: '/analytics' },      // Step 2.11에서 열림
  // { label: '기기 연결', to: '/devices' },   // Step 2.10에서 열림
]

export default function Sidebar() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const clear = useAuthStore((s) => s.clear)

  // 로그아웃 후에는 랜딩으로 보낸다. 토큰 비우고 나면 ProtectedRoute가 자동으로 /login으로 돌리긴 하지만,
  // 명시적으로 랜딩을 거쳐 "다시 시작하기" 느낌을 주는 편이 자연스러움.
  function handleLogout() {
    clear()
    navigate('/', { replace: true })
  }

  return (
    <aside className={styles.sidebar}>
      <NavLink to="/dashboard" className={styles.brand}>공과사</NavLink>

      <nav className={styles.nav} aria-label="주 메뉴">
        {MENU.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              isActive ? `${styles.navItem} ${styles.navActive}` : styles.navItem
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* 하단 사용자 블록: 닉네임 + 로그아웃 */}
      <div className={styles.user}>
        <p className={styles.userName}>{user?.nickname ?? '손님'}</p>
        <button type="button" className={styles.logout} onClick={handleLogout}>
          로그아웃
        </button>
      </div>
    </aside>
  )
}
