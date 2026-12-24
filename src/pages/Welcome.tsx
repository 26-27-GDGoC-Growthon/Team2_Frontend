import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import arrowRight from '../assets/icons/arrow-right-white.svg'
import bell from '../assets/icons/bell-feature.svg'
import chart from '../assets/icons/chart-feature.svg'
import clockRotateLeft from '../assets/icons/clock-rotate-left.svg'
import clock from '../assets/icons/clock-sm.svg'
import equals from '../assets/icons/equals.svg'
import lightbulb from '../assets/icons/lightbulb.svg'
import minus from '../assets/icons/minus.svg'
import { formatKoreanDuration } from '../utils/format'
import styles from './Welcome.module.css'

// 화면 설명용 예시 숫자(분). 서로 맞아야 하므로 한 곳에서 정하고 문구는 여기서 계산한다
const EX = { timer: 130, distraction: 18, rest: 12 }
const EX_REAL = EX.timer - EX.distraction - EX.rest
const m = (min: number) => formatKoreanDuration(min * 60)

const FEATURES = [
  {
    icon: bell,
    title: '딴짓하면 바로 알림',
    desc: '공부와 상관없는 앱을 30초 넘게 쓰면 알려 줘요.',
    chip: 'Steam, 30초째',
  },
  {
    icon: clockRotateLeft,
    title: '딴짓 구간 자동 찾기',
    desc: '나중에 기록해도 언제부터 딴짓했는지 찾아 줘요.',
    chip: '13:20~13:30 Steam 10분',
  },
  {
    icon: chart,
    title: '딴짓 습관 리포트',
    desc: '자주 딴짓하는 시간과 앱을 한눈에 보여 줘요.',
    chip: '첫 딴짓까지 평균 34분',
  },
]

// 로그인하지 않은 사용자의 소개 화면
// 히어로 + 예시 카드 + 기능 리스트 3단 구성
export default function Welcome() {
  const loggedIn = useAuthStore((s) => !!s.accessToken)
  const navigate = useNavigate()
  // 휴대폰에서 루트로 오면 QR 촬영 화면(/m)으로 바로 보낸다.
  // 노트북으로 공유받은 특정 경로를 휴대폰으로 열 때는 영향이 없도록 "/"에 한해서만 적용한다
  useEffect(() => {
    if (typeof navigator === 'undefined') return
    const ua = navigator.userAgent || ''
    const isMobile =
      /Android|iPhone|iPod/i.test(ua) ||
      (/\bMacintosh\b/.test(ua) && navigator.maxTouchPoints > 1) // iPadOS Safari
    if (isMobile) navigate('/m', { replace: true })
  }, [navigate])
  // 로그인한 유저가 홈("/")으로 오면 대시보드로 자동 이동. 참조에서는 "/"가 곧 대시보드 역할이라
  // 사이드바 "홈" 경로와 자연스럽게 맞추기 위해 Team2에서는 이 분기를 둔다
  useEffect(() => {
    if (loggedIn) navigate('/dashboard', { replace: true })
  }, [loggedIn, navigate])
  if (loggedIn) return null

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <section className={styles.hero}>
          <div>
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
            <p className={styles.sub}>
              노트북에서 쓴 앱을 보고 자동으로 구분해요.
            </p>
            <div className={styles.actions}>
              <Link to="/signup" className={styles.cta}>
                지금 시작하기
                <img src={arrowRight} alt="" width={11} />
              </Link>
              <Link to="/login" className={styles.ghost}>
                로그인
              </Link>
            </div>
          </div>

          <aside className={styles.card} aria-label="예시">
            <div className={styles.cardLabel}>
              예시, 13:00~15:10 공부한 날
            </div>
            <h2 className={styles.cardTitle}>
              타이머는 {m(EX.timer)} 켜 뒀지만,
              <br />
              진짜 공부한 시간은 {m(EX_REAL)}이에요.
            </h2>
            <div className={styles.rows}>
              <div className={styles.rowItem}>
                <span className={styles.rowIcon}>
                  <img src={clock} alt="" width={15} />
                </span>
                <div>
                  <div className={styles.rowTitle}>타이머 켜 둔 시간</div>
                  <div className={styles.rowDesc}>
                    13:00에 켜고 15:10에 껐어요
                  </div>
                </div>
                <span className={styles.rowTime}>{m(EX.timer)}</span>
              </div>
              <div className={styles.rowItem}>
                <span className={styles.rowIcon}>
                  <img src={minus} alt="" width={14} />
                </span>
                <div>
                  <div className={styles.rowTitle}>딴짓</div>
                  <div className={styles.rowDesc}>
                    13:20부터 Steam 10분, 그 뒤로 2번 더 ({m(EX.distraction - 10)})
                  </div>
                </div>
                <span className={styles.rowTime}>{m(EX.distraction)}</span>
              </div>
              <div className={styles.rowItem}>
                <span className={styles.rowIcon}>
                  <img src={minus} alt="" width={14} />
                </span>
                <div>
                  <div className={styles.rowTitle}>휴식</div>
                  <div className={styles.rowDesc}>14:00~14:12 쉬는 시간</div>
                </div>
                <span className={styles.rowTime}>{m(EX.rest)}</span>
              </div>
              <div className={styles.result}>
                <img src={equals} alt="" width={14} />
                <span className={styles.resultLabel}>진짜 공부 시간</span>
                <span className={styles.resultTime}>{m(EX_REAL)}</span>
              </div>
            </div>
            <div className={styles.tip}>
              <img src={lightbulb} alt="" width={10} />
              공부인지 딴짓인지는 AI가 판단해서 진짜 공부 시간만 계산해요.
            </div>
          </aside>
        </section>

        <section className={styles.features} aria-label="공과사가 대신 해 줘요">
          <h2 className={styles.h2}>공과사가 대신 해 줘요</h2>
          <div className={styles.featureList}>
            {FEATURES.map((f) => (
              <div key={f.title} className={styles.feature}>
                <img src={f.icon} alt="" width={16} />
                <span className={styles.featureTitle}>{f.title}</span>
                <span className={styles.featureDesc}>{f.desc}</span>
                <span className={styles.chip}>{f.chip}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
