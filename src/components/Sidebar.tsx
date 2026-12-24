import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import styles from './Sidebar.module.css'

interface NavItem {
  label: string
  to: string
  icon: ReactNode
}

// Demo 톤의 아이콘 라이브러리. 현재 색은 currentColor로 상속해 active 상태를 자연스럽게 반영
const ICONS = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 11.5l9-8 9 8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 10v10h4v-6h6v6h4V10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5l6 3.5-6 3.5V8.5z" fill="currentColor" stroke="none" />
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" />
    </svg>
  ),
  device: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="7" y="2.5" width="10" height="19" rx="2" />
      <path d="M11 18h2" strokeLinecap="round" />
    </svg>
  ),
  chart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20V4" strokeLinecap="round" />
      <path d="M4 20h16" strokeLinecap="round" />
      <path d="M8 16v-5M12 16V9M16 16v-8" strokeLinecap="round" />
    </svg>
  ),
  rules: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 6h10M4 12h10M4 18h10" strokeLinecap="round" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="18" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </svg>
  ),
  gear: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="3" />
      <path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.4.8a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.5a7 7 0 0 0-2 1.2l-2.4-.8-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.4-.8a7 7 0 0 0 2 1.2L10 21h4l.5-2.5a7 7 0 0 0 2-1.2l2.4.8 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z" strokeLinejoin="round" />
    </svg>
  ),
}


const MENU: NavItem[] = [
  { label: '대시보드', to: '/dashboard', icon: ICONS.home },
  { label: '공부 시작', to: '/study/setup', icon: ICONS.play },
  { label: '공부 기록', to: '/history', icon: ICONS.calendar },
  { label: '기기 연결', to: '/devices', icon: ICONS.device },
  { label: '통계', to: '/analytics', icon: ICONS.chart },
  { label: '프로그램 규칙', to: '/program-rules', icon: ICONS.rules },
  { label: '설정', to: '/settings', icon: ICONS.gear },
]

// 라이트 톤 사이드바. 로고 블록은 "공|사" 배지 + 서비스 이름.
// 아이콘은 inline SVG로 currentColor를 상속받아 active 색 전환을 자연스럽게 처리.
export default function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <NavLink to="/dashboard" className={styles.brand} aria-label="공과사 홈">
        <span className={styles.mark}>
          공<i />사
        </span>
        <span className={styles.brandName}>공과사</span>
      </NavLink>

      <nav className={styles.nav} aria-label="주 메뉴">
        {MENU.map((m) => (
          <NavLink
            key={m.to}
            to={m.to}
            className={({ isActive }) =>
              isActive ? `${styles.link} ${styles.active}` : styles.link
            }
          >
            <span className={styles.iconBox}>{m.icon}</span>
            {m.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
