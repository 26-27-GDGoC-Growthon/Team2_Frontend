import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { errorCode, errorMessage } from '../api/client'
import { listDevices } from '../api/devices'
import { getNotificationSettings } from '../api/settings'
import { getAnalysis, getSummary, toDateParam } from '../api/statistics'
import {
  createSession,
  getActiveSession,
  listSessions,
  restartSessionClock,
} from '../api/study'
import playWhite from '../assets/icons/play-white.svg'
import ConnectedCheck from '../components/ConnectedCheck'
import HelperPermissionNotice from '../components/HelperPermissionNotice'
import flipStyles from '../components/PhoneQrDialog.module.css'
import { useElapsed } from '../hooks/useElapsed'
import { useHelperStatus } from '../hooks/useHelperStatus'
import { holdRemoteSessionStart } from '../hooks/useRemoteSessionStart'
import { useAuthStore } from '../stores/authStore'
import type { Analysis, NotificationSettings, StatsSummary, StudySession } from '../types'
import { defaultGoal, formatKoreanDuration, studyTypeLabel, studySecondsOf } from '../utils/format'
import { isPhoneOpen } from '../utils/phone'
import { RECOVERY_SEEN_KEY } from '../utils/recovery'
import styles from './Home.module.css'

const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}
/** 월요일 시작 주 */
const startOfWeek = () => {
  const d = startOfToday()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

/** 부호가 붙은 시간 차이("+48분", "-1시간 2분"). 같으면 "변화 없음". */
function signed(seconds: number): string {
  if (Math.abs(seconds) < 60) return '변화 없음'
  return `${seconds > 0 ? '+' : '-'}${formatKoreanDuration(Math.abs(seconds))}`
}

export default function Home() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const helper = useHelperStatus()
  const [sessions, setSessions] = useState<StudySession[] | null>(null)
  const [active, setActive] = useState<StudySession | null>(null)
  const [alerts, setAlerts] = useState<NotificationSettings | null>(null)
  const [today, setToday] = useState<StatsSummary | null>(null)
  const [week, setWeek] = useState<Analysis | null>(null)
  const [weekSummary, setWeekSummary] = useState<StatsSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [startingId, setStartingId] = useState<number | null>(null)
  const elapsed = useElapsed(active)

  // 공부 시작·진행 화면 코드를 미리 받아 둔다.
  useEffect(() => {
    void import('./StudySetup')
    void import('./StudySessionPage')
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [list, act] = await Promise.all([
          listSessions(),
          getActiveSession().catch((e) => {
            if (errorCode(e) === 'NOT_FOUND') return null
            throw e
          }),
        ])
        if (cancelled) return
        // 브라우저를 닫았다 다시 연 뒤 처음 들어왔을 때, 진행 중인 세션이 있으면 복구 화면을 먼저 보여 준다.
        if (act && !sessionStorage.getItem(RECOVERY_SEEN_KEY)) {
          navigate('/recover', { replace: true })
          return
        }
        setSessions(list)
        setActive(act)
      } catch (e) {
        if (!cancelled) {
          setError(errorMessage(e))
          setSessions([])
        }
      }
    }
    void load()
    getNotificationSettings()
      .then(setAlerts)
      .catch(() => undefined)
    const day = toDateParam(new Date())
    getSummary(day, day)
      .then(setToday)
      .catch(() => undefined)
    getAnalysis('WEEK')
      .then(setWeek)
      .catch(() => undefined)
    getSummary(toDateParam(startOfWeek()), day)
      .then(setWeekSummary)
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [navigate])

  // 이 화면이 직접 이동하는 동안 멈춘 "새 공부 따라가기"는 화면을 벗어날 때 반드시 다시 켠다.
  const holdRef = useRef<(() => void) | null>(null)
  useEffect(
    () => () => {
      holdRef.current?.()
      holdRef.current = null
    },
    [],
  )

  // 시작 체크 화면이 끝나면 시작 시각을 지금으로 맞추고 공부 화면으로 이동한다.
  useEffect(() => {
    if (startingId === null) return
    let cancelled = false
    const t = window.setTimeout(() => {
      void restartSessionClock(startingId)
        .catch(() => undefined)
        .then(() => !cancelled && navigate(`/study/session/${startingId}`))
    }, 1600)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [startingId, navigate])

  const last = useMemo(
    () => [...(sessions ?? [])].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null,
    [sessions],
  )
  const firstTime = sessions !== null && last === null
  const studyType = last?.studyType ?? 'PROGRAMMING'

  async function start() {
    setLoading(true)
    setError(null)
    const custom = last && last.goal !== defaultGoal(last.studyType) ? last.goal : ''
    // 휴대폰이 열려 있으면 공부 준비 화면에서 뒤집어 시작한다.
    const devices = await listDevices().catch(() => [])
    if (devices.some(isPhoneOpen)) {
      navigate('/study/setup', { state: { goal: custom, studyType, flip: true } })
      return
    }
    holdRef.current ??= holdRemoteSessionStart()
    try {
      const goal = custom || defaultGoal(studyType)
      const s = await createSession(goal, studyType)
      setStartingId(s.id)
    } catch (err) {
      holdRef.current?.()
      holdRef.current = null
      setError(errorMessage(err))
      if (errorCode(err) === 'ACTIVE_SESSION_ALREADY_EXISTS')
        setActive(await getActiveSession().catch(() => null))
    } finally {
      setLoading(false)
    }
  }

  // 오늘: AI 판단 기록이 있으면 판단된 공부 시간, 없으면(Helper 없이 타이머만) 타이머 시간을 보여 준다.
  const todayTimer = useMemo(() => {
    const now = Date.now()
    const t0 = startOfToday().getTime()
    return (sessions ?? [])
      .filter((s) => new Date(s.startedAt).getTime() >= t0)
      .reduce((acc, s) => acc + studySecondsOf(s, now), 0)
  }, [sessions])
  const judgedStudy = today ? today.estimatedStudySeconds + today.confirmedStudySeconds : 0
  const judgedDist = today
    ? today.distractionCandidateSeconds + today.confirmedDistractionSeconds
    : 0
  const judged = judgedStudy + judgedDist > 0
  const realStudy = judged ? judgedStudy : todayTimer
  const breakSec = today?.breakSeconds ?? 0
  const barTotal = judgedStudy + judgedDist + breakSec

  const alertChip = alerts
    ? alerts.enabled
      ? `딴짓 알림 ${alerts.firstAlertSeconds}초`
      : '딴짓 알림 꺼짐'
    : null
  const dateLabel = new Date().toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })
  const nick = user?.nickname ?? ''

  return (
    <div className={styles.wrap}>
      <section className={styles.hero} aria-label="오늘의 공부">
        <div className={styles.heroMain}>
          <div className={styles.date}>{dateLabel}</div>
          <h1 className={styles.title}>
            {active
              ? `${nick}님, 공부 중이에요`
              : firstTime
                ? `${nick}님, 첫 공부를 시작해 볼까요?`
                : `${nick}님, 오늘도 집중해 봐요`}
          </h1>
          {active ? (
            <>
              <div className={styles.hint}>
                {active.status === 'PAUSED' ? '휴식 중' : '진행 중'} ·{' '}
                {Math.floor(elapsed.studySeconds / 60)}분째
              </div>
              <div className={styles.chips}>
                <span className={styles.chip}>{studyTypeLabel[active.studyType]}</span>
                <span className={styles.chip}>{active.goal}</span>
              </div>
              <div className={styles.actions}>
                <Link to={`/study/session/${active.id}`} className={styles.start}>
                  <img src={playWhite} alt="" width={12} />
                  이어서 공부하기
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className={styles.hint}>
                {firstTime ? '이 설정으로 바로 시작할 수 있어요' : '최근 설정 그대로 시작해요'}
              </div>
              <div className={styles.chips}>
                <span className={styles.chip}>{studyTypeLabel[studyType]}</span>
                {alertChip && <span className={styles.chip}>{alertChip}</span>}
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
                  다른 걸 공부하나요? <Link to="/study/setup">새로 설정하기</Link>
                </span>
              </div>
            </>
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {helper.loaded && !firstTime && (
            <div className={styles.helperLine}>
              <span
                className={`${styles.dot} ${helper.connected ? styles.dotOn : ''}`}
                aria-hidden="true"
              />
              {helper.connected
                ? `${helper.connected.deviceName} 연결됨`
                : '노트북 Helper 연결 안 됨'}
              {!helper.connected && <Link to="/devices">연결하기</Link>}
            </div>
          )}
        </div>

        <div className={styles.todayCard}>
          <div className={styles.todayLabel}>오늘 진짜 공부한 시간</div>
          <div className={`${styles.todayValue} ${realStudy === 0 ? styles.todayEmpty : ''}`}>
            {formatKoreanDuration(realStudy)}
          </div>
          {today && today.totalSessionSeconds > 0 ? (
            <>
              <div className={styles.todaySub}>
                타이머 {formatKoreanDuration(today.totalSessionSeconds)} 중
              </div>
              {barTotal > 0 && (
                <>
                  <div className={styles.bar} role="img" aria-label="공부·딴짓·휴식 비율">
                    <span style={{ flex: judgedStudy, background: 'var(--cls-study)' }} />
                    <span style={{ flex: judgedDist, background: 'var(--cls-distraction)' }} />
                    <span style={{ flex: breakSec, background: 'var(--cls-break)' }} />
                  </div>
                  <div className={styles.legend}>
                    {judgedDist > 0 && (
                      <span>
                        <i style={{ background: 'var(--cls-distraction)' }} />
                        딴짓 <b>{formatKoreanDuration(judgedDist)}</b>
                      </span>
                    )}
                    {breakSec > 0 && (
                      <span>
                        <i style={{ background: 'var(--cls-break)' }} />
                        휴식 <b>{formatKoreanDuration(breakSec)}</b>
                      </span>
                    )}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className={styles.todaySub}>공부를 끝내면 여기에 쌓여요.</div>
          )}
        </div>
      </section>

      <HelperPermissionNotice device={helper.connected} />

      {helper.loaded && !helper.connected && (
        <section className={styles.banner} aria-label="Helper 연결">
          <span className={styles.bannerDot} aria-hidden="true" />
          <div className={styles.bannerText}>
            <div className={styles.bannerTitle}>
              {helper.lost
                ? 'Helper 연결이 끊겼어요'
                : 'Helper를 연결하면 딴짓을 자동으로 찾아 줘요'}
            </div>
            <div className={styles.bannerDesc}>
              노트북에 작은 프로그램을 설치해요 · 약 2분 · 나중에 해도 돼요
            </div>
          </div>
          <Link to="/devices" className={styles.bannerBtn}>
            {helper.lost ? '다시 연결하기' : '연결하기'}
          </Link>
        </section>
      )}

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
                {week ? formatKoreanDuration(week.studySeconds.current) : '—'}
              </div>
            </div>
            <div>
              <div className={styles.statLabel}>딴짓</div>
              <div className={styles.statValue}>
                {week ? `${week.distractionCount.current}번` : '—'}
              </div>
            </div>
            <div>
              <div className={styles.statLabel}>첫 딴짓까지</div>
              <div className={styles.statValue}>
                {weekSummary?.firstDistraction.averageSeconds != null
                  ? `평균 ${Math.max(1, Math.round(weekSummary.firstDistraction.averageSeconds / 60))}분`
                  : '—'}
              </div>
            </div>
            <div>
              <div className={styles.statLabel}>지난주보다</div>
              <div className={styles.statValue}>
                {week && (week.studySeconds.previous > 0 || week.studySeconds.current > 0)
                  ? signed(week.studySeconds.current - week.studySeconds.previous)
                  : '—'}
              </div>
            </div>
          </div>
        </section>
      )}

      {firstTime && (
        <p className={styles.guide}>
          처음이라 궁금한 게 있으면 <Link to="/guide">사용법</Link>을 봐 주세요.
        </p>
      )}

      {startingId !== null && (
        <div className={flipStyles.flashFull}>
          <ConnectedCheck title="공부를 시작하였습니다." />
        </div>
      )}
    </div>
  )
}
