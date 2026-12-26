import { NavLink, useLocation } from 'react-router-dom'
import calendar from '../assets/icons/calendar.svg'
import chartLine from '../assets/icons/chart-line.svg'
import gear from '../assets/icons/gear.svg'
import house from '../assets/icons/house-dark.svg'
import question from '../assets/icons/circle-question.svg'
import { useAuthStore } from '../stores/authStore'
import Brand from './Brand'
import styles from './Layout.module.css'

interface NavItem {
  label: string
  to?: string
  icon: string
  dark?: boolean
  // 로그인한 뒤에만 보이는 메뉴
  authOnly?: boolean
  // 정확히 이 경로일 때만 활성
  end?: boolean
  // 이 경로 하위 화면에서도 활성 표시
  alsoActive?: string[]
}

// 참조 디자인과 동일한 5개 메뉴. 경로는 Team2 라우팅에 맞춰 조정
// (참조의 /statistics는 Team2에서 /analytics로 대응)
// 홈은 참조와 동일하게 "/"로 간다. 로그인 유저는 홈에서 대시보드 CTA로 진입한다
const items: NavItem[] = [
  { label: '홈', to: '/', icon: house, dark: true, end: true },
  {
    label: '공부 기록',
    to: '/history',
    icon: calendar,
    alsoActive: ['/study/result', '/history'],
  },
  { label: '습관 분석', to: '/analytics', icon: chartLine },
  { label: '설정', to: '/settings', icon: gear, alsoActive: ['/devices'] },
  { label: '사용법', to: '/guide', icon: question },
]

function NavIcon({ item, active }: { item: NavItem; active: boolean }) {
  const cls = [
    styles.icon,
    active ? styles.iconActive : item.dark ? styles.iconDim : '',
  ].join(' ')
  return (
    <span className={styles.iconBox}>
      <img src={item.icon} alt="" className={cls} />
    </span>
  )
}

export default function Sidebar() {
  const { pathname } = useLocation()
  const loggedIn = useAuthStore((s) => !!s.accessToken)
  const visible = items.filter((i) => loggedIn || !i.authOnly)
  const isOn = (item: NavItem, routerActive: boolean) =>
    routerActive ||
    (item.alsoActive?.some((p) => pathname.startsWith(p)) ?? false)

  return (
    <aside className={styles.sidebar}>
      <Brand className={styles.brand} />
      <nav className={styles.nav} aria-label="주 메뉴">
        {visible.map((item) =>
          item.to ? (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `${styles.link} ${isOn(item, isActive) ? styles.active : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  <NavIcon item={item} active={isOn(item, isActive)} />
                  {item.label}
                </>
              )}
            </NavLink>
          ) : (
            <span
              key={item.label}
              className={`${styles.link} ${styles.disabled}`}
              aria-disabled="true"
              title="준비 중"
            >
              <NavIcon item={item} active={false} />
              {item.label}
            </span>
          ),
        )}
      </nav>
    </aside>
  )
}
