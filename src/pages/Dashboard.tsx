import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import playWhite from '../assets/icons/play-white.svg'
import { errorMessage } from '../api/client'
import { getStatistics, type PeriodStats } from '../api/statistics'
import { getActiveSession, listSessions, startSession } from '../api/study'
import { useAuthStore } from '../stores/authStore'
import type { StudySession } from '../types'
import { formatKoreanDuration, studyTypeLabel } from '../utils/format'
import styles from './Dashboard.module.css'

// 월요일 시작 주
const startOfWeek = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

const toYmd = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const n = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${n}`
}

// studyType별 기본 목표 문구. 다른 유형이 추가되면 여기에 함께
const DEFAULT_GOAL: Record<string, string> = {
  PROGRAMMING: '코딩 공부',
}
const goalFor = (t: StudySession['studyType']) =>
  DEFAULT_GOAL[t as string] ?? '공부'

// 공부 시작 직후 가장 많이 들어오는 홈. 상태(진행 중/첫 공부/평소) 세 가지 메시지와 오늘 요약
export default function Dashboard() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const [sessions, setSessions] = useState<StudySession[] | null>(null)
  const [active, setActive] = useState<StudySession | null>(null)
  const [today, setToday] = useState<PeriodStats | null>(null)
  const [week, setWeek] = useState<PeriodStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [list, act] = await Promise.all([
          listSessions(),
          getActiveSession().catch(() => null),
        ])
        if (cancelled) return
        setSessions(list)
        setActive(act)
      } catch (e) {
        if (!cancelled) {
          setError(errorMessage(e))
          setSessions([])
        }
      }
    })()
    const day = toYmd(new Date())
    getStatistics(day, day)
      .then((t) => !cancelled && setToday(t))
      .catch(() => undefined)
    getStatistics(toYmd(startOfWeek()), day)
      .then((w) => !cancelled && setWeek(w))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const last = useMemo(
    () =>
      [...(sessions ?? [])].sort((a, b) =>
        b.startedAt.localeCompare(a.startedAt),
      )[0] ?? null,
    [sessions],
  )
  const firstTime = sessions !== null && last === null
  const studyType = last?.studyType ?? 'PROGRAMMING'

  async function start() {
    setLoading(true)
    setError(null)
    try {
      const goal =
        last && last.goal !== goalFor(last.studyType)
          ? last.goal
          : goalFor(studyType)
      const s = await startSession({ goal, studyType })
      navigate(`/study/session/${s.id}`)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  const todayStudy = today?.totalStudySeconds ?? 0
  const todayDist = today?.totalDistractionSeconds ?? 0
  const todayBreak = today?.totalBreakSeconds ?? 0
  const todayHasData = (today?.sessionCount ?? 0) > 0
  const barTotal = todayStudy + todayDist + todayBreak
  const dateLabel = new Date().toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })
  const nick = user?.nickname ?? '손님'
  const title = active
    ? `${nick}님, 공부 중이에요`
    : firstTime
      ? `${nick}님, 첫 공부를 시작해 볼까요?`
      : `${nick}님, 오늘도 집중해 봐요`

  return (
    <div className={styles.wrap}>
      <section className={styles.hero} aria-label="오늘의 공부">
        <div className={styles.heroMain}>
          <div className={styles.date}>{dateLabel}</div>
          <h1 className={styles.title}>{title}</h1>
          {active ? (
            <>
              <div className={styles.hint}>진행 중</div>
              <div className={styles.chips}>
                <span className={styles.chip}>
                  {studyTypeLabel[active.studyType] ?? ''}
                </span>
                <span className={styles.chip}>{active.goal}</span>
              </div>
              <div className={styles.actions}>
                <Link
                  to={`/study/session/${active.id}`}
                  className={styles.start}
                >
                  <img src={playWhite} alt="" width={12} />
                  이어서 공부하기
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className={styles.hint}>
                {firstTime
                  ? '이 설정으로 바로 시작할 수 있어요'
                  : '최근 설정 그대로 시작해요'}
              </div>
              <div className={styles.chips}>
                <span className={styles.chip}>
                  {studyTypeLabel[studyType] ?? ''}
                </span>
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.start}
                  disabled={loading || sessions === null}
                  onClick={() => void start()}
                >
                  <img src={playWhite} alt="" width={12} />
                  {loading ? '시작하는 중…' : '공부 시작'}
                </button>
                <span className={styles.other}>
                  다른 걸 공부하나요?{' '}
                  <Link to="/study/setup">새로 설정하기</Link>
                </span>
              </div>
            </>
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </div>

        <div className={styles.todayCard}>
          <div className={styles.todayLabel}>오늘 진짜 공부한 시간</div>
          <div
            className={`${styles.todayValue} ${todayStudy === 0 ? styles.todayEmpty : ''}`}
          >
            {formatKoreanDuration(todayStudy)}
          </div>
          {todayHasData && barTotal > 0 ? (
            <>
              <div
                className={styles.bar}
                role="img"
                aria-label="공부 딴짓 휴식 비율"
              >
                <span
                  style={{
                    flex: todayStudy,
                    background: 'var(--cls-study)',
                  }}
                />
                <span
                  style={{
                    flex: todayDist,
                    background: 'var(--cls-distraction)',
                  }}
                />
                <span
                  style={{
                    flex: todayBreak,
                    background: 'var(--cls-break)',
                  }}
                />
              </div>
              <div className={styles.legend}>
                {todayDist > 0 && (
                  <span>
                    <i style={{ background: 'var(--cls-distraction)' }} />
                    딴짓 <b>{formatKoreanDuration(todayDist)}</b>
                  </span>
                )}
                {todayBreak > 0 && (
                  <span>
                    <i style={{ background: 'var(--cls-break)' }} />
                    휴식 <b>{formatKoreanDuration(todayBreak)}</b>
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className={styles.todaySub}>
              공부를 끝내면 여기에 쌓여요.
            </div>
          )}
        </div>
      </section>

      {!firstTime && sessions !== null && (
        <section className={styles.week} aria-label="이번 주">
          <div className={styles.weekHead}>
            <h2 className={styles.h2}>이번 주</h2>
            <Link to="/analytics" className={styles.more}>
              습관 분석 보기 ›
            </Link>
          </div>
          <div className={styles.weekGrid}>
            <div>
              <div className={styles.statLabel}>진짜 공부</div>
              <div className={`${styles.statValue} ${styles.green}`}>
                {week ? formatKoreanDuration(week.totalStudySeconds) : '—'}
              </div>
            </div>
            <div>
              <div className={styles.statLabel}>딴짓</div>
              <div className={styles.statValue}>
                {week
                  ? formatKoreanDuration(week.totalDistractionSeconds)
                  : '—'}
              </div>
            </div>
            <div>
              <div className={styles.statLabel}>세션 수</div>
              <div className={styles.statValue}>
                {week ? `${week.sessionCount}회` : '—'}
              </div>
            </div>
            <div>
              <div className={styles.statLabel}>휴식</div>
              <div className={styles.statValue}>
                {week ? formatKoreanDuration(week.totalBreakSeconds) : '—'}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
