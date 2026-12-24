import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import mugHot from '../assets/icons/mug-hot.svg'
import playWhite from '../assets/icons/play-white.svg'
import stop from '../assets/icons/stop.svg'
import { errorMessage } from '../api/client'
import { listDevices } from '../api/devices'
import { getNotificationSettings } from '../api/settings'
import {
  endSession,
  getActivities,
  getSession,
  pauseSession,
  resumeSession,
} from '../api/study'
import ActivityTimeline from '../components/ActivityTimeline'
import ui from '../components/ui.module.css'
import { useElapsed } from '../hooks/useElapsed'
import {
  isPhonePlatform,
  type Activity,
  type Classification,
  type Device,
  type NotificationSettings,
  type StudySession as Session,
} from '../types'
import {
  formatClock,
  formatHM,
  formatKoreanDuration,
  studyTypeLabel,
} from '../utils/format'
import styles from './StudySession.module.css'

export default function StudySession() {
  const id = Number(useParams().sessionId)
  const navigate = useNavigate()
  const [session, setSession] = useState<Session | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  // null = 아직 /api/devices 응답 전. 초기 로딩 중에는 Helper 안내 배너를 보여 주지 않는다
  const [devices, setDevices] = useState<Device[] | null>(null)
  const [alertCfg, setAlertCfg] = useState<NotificationSettings | null>(null)
  const [preview, setPreview] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const elapsed = useElapsed(session)

  const refresh = useCallback(async () => {
    try {
      const [s, a, d] = await Promise.all([
        getSession(id),
        getActivities(id),
        listDevices().catch(() => [] as Device[]),
      ])
      setSession(s)
      setActivities(a)
      setDevices(d)
      setError(null)
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [id])

  // 알림 설정은 세션 중 바뀌지 않으니 한 번만 읽는다
  useEffect(() => {
    void getNotificationSettings().then(setAlertCfg)
  }, [])

  // 알림 미리보기 토스트는 3초 뒤 자동으로 사라진다
  useEffect(() => {
    if (!preview) return
    const t = window.setTimeout(() => setPreview(false), 3000)
    return () => window.clearTimeout(t)
  }, [preview])

  const helperDevice =
    (devices ?? []).find((d) => !isPhonePlatform(d.platform) && d.status === 'CONNECTED') ?? null
  const phoneDevice =
    (devices ?? []).find((d) => isPhonePlatform(d.platform) && d.status === 'CONNECTED') ?? null
  const devicesLoaded = devices !== null
  const alertLabel = alertCfg
    ? alertCfg.enabled
      ? `딴짓 알림 ${alertCfg.firstAlertSeconds}초`
      : '딴짓 알림 꺼짐'
    : null

  useEffect(() => {
    if (!Number.isFinite(id)) return
    void refresh()
    // Helper 실시간 통신이 없어 3초 폴링으로 세션과 활동을 따라간다
    const timer = window.setInterval(() => void refresh(), 3000)
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [id, refresh])

  // 세션이 외부에서 끝나면 결과 화면으로 넘긴다
  useEffect(() => {
    if (session?.status === 'COMPLETED') {
      navigate(`/study/result/${id}`, { replace: true })
    }
  }, [session?.status, id, navigate])

  const stats = useMemo(() => {
    const sum = (c: Classification) =>
      activities
        .filter((a) => a.effectiveClassification === c)
        .reduce((acc, a) => acc + a.durationSeconds, 0)
    return { distraction: sum('DISTRACTION_CANDIDATE') }
  }, [activities])

  async function run(fn: (id: number) => Promise<Session>) {
    setBusy(true)
    try {
      setSession(await fn(id))
      setError(null)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function finish() {
    if (!window.confirm('공부를 끝낼까요?')) return
    await run(endSession)
    navigate(`/study/result/${id}`, { replace: true })
  }

  if (!Number.isFinite(id)) return <Navigate to="/dashboard" replace />
  if (!session) {
    return error ? (
      <p className={ui.error}>{error}</p>
    ) : (
      <p style={{ padding: 40 }}>불러오는 중…</p>
    )
  }
  if (session.status === 'COMPLETED') return null

  const paused = session.status === 'PAUSED'
  const t0 = new Date(session.startedAt).getTime()
  const serverMs = session.serverTime ? new Date(session.serverTime).getTime() : Date.now()
  const nowMs = serverMs
  const t1 = Math.max(nowMs, t0 + 60_000)

  const nowUsing = (() => {
    const sorted = [...activities].sort((x, y) => x.startedAt.localeCompare(y.startedAt))
    const last = sorted.at(-1)
    if (!last || nowMs - new Date(last.endedAt).getTime() > 60_000) return null
    let startMs = new Date(last.startedAt).getTime()
    for (let i = sorted.length - 2; i >= 0; i--) {
      const prev = sorted[i]
      if (prev.appName !== last.appName || startMs - new Date(prev.endedAt).getTime() > 5000) break
      startMs = new Date(prev.startedAt).getTime()
    }
    return {
      name: last.appName,
      distraction: last.effectiveClassification === 'DISTRACTION_CANDIDATE',
      seconds: Math.max(0, (nowMs - startMs) / 1000),
    }
  })()

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={`${styles.status} ${paused ? styles.statusPaused : ''}`}>
          <span className={styles.statusDot} aria-hidden="true" />
          {paused ? '휴식 중' : '기록 중'}
          {devicesLoaded &&
            ` · ${helperDevice ? 'Helper 연결됨' : 'Helper 없이 브라우저 탭만 기록 중'}`}
        </span>
        <div className={styles.headRight}>
          {/* 서버와 주기적으로 통신하고 있으면 실시간 연결 상태로 간주한다 */}
          <span title="세션 상태를 주기적으로 서버와 맞추고 있어요">
            {error ? '재연결 중…' : '실시간 연결됨'}
          </span>
          {phoneDevice && <span>휴대폰 연결 완료</span>}
          <button
            type="button"
            className={styles.previewBtn}
            onClick={() => setPreview(true)}
          >
            알림 미리보기
          </button>
        </div>
      </header>

      {preview && (
        <div className={styles.previewToast} role="status" aria-live="polite">
          <b>딴짓이 감지됐어요</b>
          <p>지금 쓰는 프로그램을 잠깐 확인해 보세요.</p>
        </div>
      )}

      {devicesLoaded && !helperDevice && (
        <section className={styles.banner} aria-label="기기 연결 안내">
          <span className={styles.bannerDot} aria-hidden="true" />
          <div className={styles.bannerText}>
            <div className={styles.bannerTitle}>Helper를 연결하면 딴짓을 자동으로 찾아 줘요</div>
            <div className={styles.bannerDesc}>
              지금은 이 브라우저 탭 활동만 기록하고 있어요. 공부는 계속해도 돼요.
            </div>
          </div>
          <Link to="/devices" className={styles.bannerBtn}>
            연결하기
          </Link>
        </section>
      )}

      <section className={styles.focus} aria-label="타이머">
        <div className={styles.focusMain}>
          <div className={styles.goalLabel}>
            오늘의 목표, {studyTypeLabel[session.studyType]}
          </div>
          <h1 className={styles.goal}>{session.goal}</h1>
          <div className={styles.timer} role="timer" aria-label="공부 시간">
            {formatClock(elapsed.studySeconds)}
          </div>
          <div className={styles.meta}>
            {formatHM(t0)} 시작{alertLabel ? ` · ${alertLabel}` : ''}
          </div>
        </div>
        <div className={styles.focusSide}>
          <div className={styles.actions}>
            {paused ? (
              <button
                className={styles.act}
                disabled={busy}
                onClick={() => void run(resumeSession)}
              >
                <img src={playWhite} alt="" width={10} style={{ filter: 'brightness(0)' }} />
                다시 시작
              </button>
            ) : (
              <button
                className={styles.act}
                disabled={busy}
                onClick={() => void run(pauseSession)}
              >
                <img src={mugHot} alt="" width={13} />
                휴식
              </button>
            )}
            <button
              className={`${styles.act} ${styles.actPrimary}`}
              disabled={busy}
              onClick={() => void finish()}
            >
              <img src={stop} alt="" width={10} />
              공부 끝내기
            </button>
          </div>
        </div>
        {error && (
          <p className={`${ui.error} ${styles.errorMsg}`} role="alert">
            {error}
          </p>
        )}
      </section>

      <section className={styles.panel} aria-label="지금까지의 흐름">
        <div className={styles.panelHead}>
          <h2 className={styles.h2}>지금까지의 흐름</h2>
          <span className={styles.legend}>
            <span>
              <i style={{ background: 'var(--cls-study)' }} />
              공부
            </span>
            <span>
              <i style={{ background: 'var(--cls-distraction)' }} />
              딴짓
            </span>
            <span>
              <i style={{ background: 'var(--cls-break)' }} />
              휴식
            </span>
          </span>
        </div>
        <ActivityTimeline activities={activities} startMs={t0} endMs={t1} live />
      </section>

      <div className={styles.two}>
        <section className={styles.panel} aria-label="지금 쓰는 프로그램">
          <div className={styles.panelHead}>
            <h2 className={styles.h2}>지금 쓰는 프로그램</h2>
          </div>
          {nowUsing ? (
            <div className={styles.using}>
              <div className={styles.usingName}>{nowUsing.name}</div>
              <div
                className={`${styles.usingTag} ${nowUsing.distraction ? styles.usingDist : ''}`}
              >
                {nowUsing.distraction ? '딴짓' : '공부'}, {formatKoreanDuration(nowUsing.seconds)}째
              </div>
            </div>
          ) : (
            <p className={styles.empty}>최근 활동 기록이 없어요.</p>
          )}
        </section>

        <section className={styles.panel} aria-label="이번 공부의 딴짓">
          <div className={styles.panelHead}>
            <h2 className={styles.h2}>이번 공부의 딴짓</h2>
            <span className={styles.metaRight}>
              딴짓 {session.distractionCount}번
              {stats.distraction > 0 ? `, ${formatKoreanDuration(stats.distraction)}` : ''}
            </span>
          </div>
          {stats.distraction === 0 ? (
            <p className={styles.empty}>아직 딴짓이 없어요. 잘하고 있어요!</p>
          ) : (
            <p className={styles.empty}>딴짓 구간은 결과 화면에서 자세히 확인할 수 있어요.</p>
          )}
        </section>
      </div>
    </div>
  )
}
