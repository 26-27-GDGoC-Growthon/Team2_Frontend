import { Link } from 'react-router-dom'
import styles from './Welcome.module.css'

// 랜딩에 보여 줄 기능 세 가지. 문구만 바꿀 일이 많아 상수로 처리함.
const FEATURES = [
  {
    title: '딴짓하면 바로 알림',
    desc: '공부와 상관없는 앱을 30초 넘게 쓰면 알려 줘요.',
  },
  {
    title: '딴짓 구간 자동 찾기',
    desc: '나중에 기록해도 언제부터 딴짓했는지 찾아 줘요.',
  },
  {
    title: '딴짓 습관 리포트',
    desc: '자주 딴짓하는 시간과 앱을 한눈에 보여 줘요.',
  },
]

// 로그인 전/후 공통 랜딩. 일단은 소개 문구와 기능 요약만 보여 주고,
// 로그인 상태 분기(대시보드로 바로 보내기 등)는 인증 붙은 다음에 진행예정
export default function Welcome() {
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        {/* 히어로: 한 줄 메시지 + 설명 */}
        <section className={styles.hero}>
          <h1 className={styles.h1}>
            타이머 시간 말고,
            <br />
            진짜 공부 시간.
          </h1>
          <p className={styles.lead}>
            타이머만 켜 두세요.
            <br />
            공부한 시간과 딴짓한 시간을 나눠 보여 줘요.
          </p>
          <div className={styles.actions}>
            {/* 주 액션은 회원가입으로, 이미 쓰는 사람은 로그인으로 */}
            <Link to="/signup" className={styles.cta}>
              지금 시작하기
            </Link>
            <Link to="/login" className={styles.ghost}>
              로그인
            </Link>
          </div>
        </section>

        {/* 기능 요약: 3개 카드. 모바일에서는 CSS로 세로 정렬된다. */}
        <section className={styles.features} aria-label="주요 기능">
          {FEATURES.map((f) => (
            <div key={f.title} className={styles.feature}>
              <h2 className={styles.featureTitle}>{f.title}</h2>
              <p className={styles.featureDesc}>{f.desc}</p>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
