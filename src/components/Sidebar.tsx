import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import styles from './Sidebar.module.css'

// 사이드바 메뉴. '설정'은 Step 2.12에서 추가된 라우트.
const MENU = [
  { label: '대시보드', to: '/dashboard' },
  { label: '공부 시작', to: '/study/setup' },
  { label: '공부 기록', to: '/history' },
  { label: '기기 연결', to: '/devices' },
  { label: '통계', to: '/analytics' },
  { label: '프로그램 규칙', to: '/program-rules' },
  { label: '설정', to: '/settings' },
]

export default function Sidebar() {
  const user = useAuthStore((s) => s.user)
  const clear = useAuthStore((s) => s.clear)
  const navigate = useNavigate()

  // 아바타 자리채움. 닉네임 첫 글자 → 없으면 이메일 첫 글자 → 그래도 없으면 물음표.
  const initial = (user?.nickname?.[0] ?? user?.email?.[0] ?? '?').toUpperCase()

  function handleLogout() {
    clear()
    navigate('/login')
  }

  return (
    <aside className={styles.sidebar}>
      {/* 상단 브랜드: 심볼 + 이름. 클릭 시 대시보드로 복귀 */}
      <Link to="/dashboard" className={styles.brand}>
        <span className={styles.logo} aria-hidden>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M4 5c0-1 1-2 2-2h12c1 0 2 1 2 2v14c0 1-1 2-2 2H6c-1 0-2-1-2-2V5z" />
            <path d="M8 7h8M8 11h8M8 15h5" strokeLinecap="round" />
          </svg>
        </span>
        <span className={styles.brandText}>공과사</span>
      </Link>

      {/* 메인 메뉴 */}
      <nav className={styles.nav}>
        {MENU.map((m) => (
          <NavLink
            key={m.to}
            to={m.to}
            className={({ isActive }) =>
              isActive ? `${styles.navItem} ${styles.navActive}` : styles.navItem
            }
          >
            {m.label}
          </NavLink>
        ))}
      </nav>

      {/* 하단 사용자 영역 */}
      <div className={styles.user}>
        <div className={styles.userRow}>
          <span className={styles.avatar}>{initial}</span>
          <span className={styles.userMeta}>
            <span className={styles.userName}>{user?.nickname ?? '사용자'}</span>
            <span className={styles.userEmail}>{user?.email ?? ''}</span>
          </span>
        </div>
        <button className={styles.logout} onClick={handleLogout} type="button">
          로그아웃
        </button>
      </div>
    </aside>
  )
}
