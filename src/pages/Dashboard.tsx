import { Link } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import styles from './Dashboard.module.css'

// 이전엔 CTA가 '준비 중' 상태의 비활성 버튼이었다. 이번 PR에서 공부 시작 화면이 생겼으므로
// Link로 교체해 실제로 이동 가능하게 바꾼다. 스타일은 그대로 유지(CSS에서 text-decoration만 조정).
export default function Dashboard() {
  const user = useAuthStore((s) => s.user)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.greeting}>안녕하세요,</p>
        <h1 className={styles.name}>{user?.nickname ?? '손님'}님</h1>
      </header>

      <section className={styles.ctaCard}>
        <h2 className={styles.ctaTitle}>지금 공부를 시작해 볼까요?</h2>
        <p className={styles.ctaSub}>
          타이머만 켜 두면 공부한 시간과 딴짓한 시간을 나눠 보여 드려요.
        </p>
        {/* placeholder였던 비활성 button -> 실제 라우트 Link */}
        <Link to="/study/setup" className={styles.ctaBtn}>
          공부 시작
        </Link>
      </section>

      <section className={styles.emptyCards}>
        <article className={styles.emptyCard}>
          <h3 className={styles.emptyTitle}>오늘 공부한 시간</h3>
          <p className={styles.emptyBody}>아직 기록이 없어요.</p>
        </article>
        <article className={styles.emptyCard}>
          <h3 className={styles.emptyTitle}>최근 공부</h3>
          <p className={styles.emptyBody}>공부 세션을 시작하면 여기에 쌓여요.</p>
        </article>
      </section>
    </div>
  )
}
