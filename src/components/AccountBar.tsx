import { Link, useNavigate } from 'react-router-dom'
import Avatar from './Avatar'
import { useAuthStore } from '../stores/authStore'
import styles from './AccountBar.module.css'

// 로그인한 화면 오른쪽 위의 공통 영역: 프로필(마이페이지) / 로그아웃
// Team2 백엔드에는 /api/auth/logout이 없어 로그아웃은 토큰만 비운다
export default function AccountBar() {
  const user = useAuthStore((s) => s.user)
  const clear = useAuthStore((s) => s.clear)
  const navigate = useNavigate()
  function signOut() {
    clear()
    navigate('/', { replace: true })
  }
  return (
    <div className={styles.bar}>
      <Link
        to="/mypage"
        className={styles.user}
        aria-label={`마이페이지 (${user?.nickname ?? ''})`}
      >
        <Avatar
          className={styles.avatar}
          nickname={user?.nickname}
          url={user?.avatarUrl}
        />
        <span className={styles.nick}>{user?.nickname}</span>
      </Link>
      <button className={styles.logout} onClick={() => signOut()}>
        로그아웃
      </button>
    </div>
  )
}
