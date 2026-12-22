import { useAuthStore } from '../stores/authStore'
import styles from './Dashboard.module.css'

// 로그인 뒤 처음 보는 화면. 지금은 환영 메시지와 공부 시작 유도 카드만 보여 주고,
// Step 2.4에서 쓰던 임시 "로그아웃 버튼 + 홈 링크" placeholder는 Sidebar가 대신하므로 지웠다.
export default function Dashboard() {
  const user = useAuthStore((s) => s.user)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.greeting}>안녕하세요,</p>
        <h1 className={styles.name}>{user?.nickname ?? '손님'}님</h1>
      </header>

      {/* 공부 시작 유도 카드. 아직 세션 화면이 없어 버튼은 비활성됨. */}
      <section className={styles.ctaCard}>
        <h2 className={styles.ctaTitle}>지금 공부를 시작해 볼까요?</h2>
        <p className={styles.ctaSub}>
          타이머만 켜 두면 공부한 시간과 딴짓한 시간을 나눠 보여 드려요.
        </p>
        <button type="button" className={styles.ctaBtn} disabled>
          공부 시작 (준비 중)
        </button>
      </section>

      {/* 아직 데이터가 없을 때의 안내 카드. 세션 기록이 생기면 실제 값으로 교체 */}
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
