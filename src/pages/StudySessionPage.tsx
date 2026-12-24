import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import mugHot from '../assets/icons/mug-hot.svg'
import playWhite from '../assets/icons/play-white.svg'
import stop from '../assets/icons/stop.svg'
import { errorMessage } from '../api/client'
import { listDevices } from '../api/devices'
import { realtimeEvents } from '../api/realtime'
import { getNotificationSettings } from '../api/settings'
import {
  completeSession,
  getActivities,
  getSession,
  pauseSession,
  resumeSession,
  updateActivity,
} from '../api/study'
import ActivityTimeline from '../components/ActivityTimeline'
import ConfirmEndDialog from '../components/ConfirmEndDialog'
import DistractionAlert from '../components/DistractionAlert'
import StudyEnded from '../components/StudyEnded'
import ui from '../components/ui.module.css'
import { useElapsed } from '../hooks/useElapsed'
import { REALTIME_ENABLED } from '../realtime/bus'
import { LongPollClient } from '../utils/longPollClient'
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

// 딴짓 활동이 "이어지는 하나의 흐름"으로 묶이는지 판단할 때 쓰는 허용 공백(ms)
const ALERT_RUN_GAP_MS = 5000
// 마지막 활동이 끝난 지 이 시간이 지나면 새로운 딴짓이 아니라고 보고 알리지 않는다
const ALERT_STALE_MS = 90_000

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
  // 사용자가 알림을 "나중에"로 미룬 활동과 미룬 시각(ms). 반복 알림 간격이 지나면 다시 뜬다
  const [snoozed, setSnoozed] = useState<Record<number, number>>({})
  // "공부 끝내기"를 누른 시각(ms). null이 아니면 종료 확인 팝업이 떠 있다
  const [endAsk, setEndAsk] = useState<number | null>(null)
  // 실시간 알림(롱 폴)이 서버와 연결돼 있는지. 연결돼 있으면 폴링 간격을 길게 늘인다
  const [rtOnline, setRtOnline] = useState(false)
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

  // 롱폴 콜백에서 refresh의 최신 버전을 쓸 수 있게 ref로 흘려둔다
  const refreshRef = useRef(refresh)
  useEffect(() => {
    refreshRef.current = refresh
  })

  // 실시간 알림(롱 폴): 다른 기기(휴대폰 등)에서 공부가 끝나거나 활동이 추가되면 바로 다시 조회한다
  useEffect(() => {
    if (!Number.isFinite(id) || !REALTIME_ENABLED) return
    const client = new LongPollClient({
      fetchEvents: realtimeEvents,
      onConnected: () => void refreshRef.current(),
      onEvent: (e) => {
        if (e.type.startsWith('SESSION_') || e.type === 'ACTIVITY_UPSERTED') {
          void refreshRef.current()
        }
      },
      onStatus: setRtOnline,
    })
    client.start()
    return () => {
      client.stop()
      setRtOnline(false)
    }
  }, [id])

  useEffect(() => {
    if (!Number.isFinite(id)) return
    void refresh()
    // 실시간 연결이 있으면 안전망으로 10초, 끊겼으면 3초 폴링으로 변경을 따라간다
    const timer = window.setInterval(() => void refresh(), rtOnline ? 10_000 : 3000)
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [id, refresh, rtOnline])

  // 세션이 끝난 뒤의 이동은 StudyEnded(체크 전환 화면)가 맡는다. 1.6초 뒤 결과 화면으로 넘어간다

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

  // 팝업의 "공부 종료"에서 호출. 사용자가 버튼을 누른 시점을 기준으로 서버에 끝 시각을 보내고,
  // 성공하면 결과 화면으로 넘어간다. 실패하면 에러만 표시하고 세션은 그대로 둔다
  async function confirmEnd(tappedMs: number) {
    setBusy(true)
    try {
      const next = await completeSession(id, Date.now() - tappedMs)
      setSession(next)
      setError(null)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
      setEndAsk(null)
    }
  }

  if (!Number.isFinite(id)) return <Navigate to="/dashboard" replace />
  if (!session) {
    return error ? (
      <p className={ui.error}>{error}</p>
    ) : (
      <p style={{ padding: 40 }}>불러오는 중…</p>
    )
  }
  if (session.status === 'COMPLETED')
    return (
      <StudyEnded
        onDone={() => navigate(`/study/result/${id}`, { replace: true })}
      />
    )

  const paused = session.status === 'PAUSED'
  const t0 = new Date(session.startedAt).getTime()
  const serverMs = session.serverTime ? new Date(session.serverTime).getTime() : Date.now()
  const nowMs = serverMs
  const t1 = Math.max(nowMs, t0 + 60_000)

  // "이번 공부의 딴짓" 목록: 딴짓 활동(DISTRACTION_CANDIDATE)만 추려
  // 같은 앱이 5초 이내 공백으로 이어지면 한 묶음으로 본다. 묶음마다 시작 시각, 앱 이름들, 지속시간 합을 보여 준다
  const distRuns = (() => {
    const sorted = [...activities].sort((x, y) => x.startedAt.localeCompare(y.startedAt))
    const runs: Activity[][] = []
    for (const a of sorted) {
      if (a.effectiveClassification !== 'DISTRACTION_CANDIDATE') continue
      const prev = runs.at(-1)?.at(-1)
      const gap = prev
        ? new Date(a.startedAt).getTime() - new Date(prev.endedAt).getTime()
        : Infinity
      if (prev && prev.appName === a.appName && gap <= 5000) runs[runs.length - 1].push(a)
      else runs.push([a])
    }
    return runs
  })()

  // 딴짓 알림 흐름 계산
  // 지금 이어지는 딴짓 후보(아직 사용자가 판단하지 않은 것)가 알림 기준 시간을 넘겼으면 알림 대상이 된다.
  // 참조와 달리 Team2는 Helper의 에피소드 API를 쓰지 않아 웹이 자체 기준으로만 판단한다.
  const isOpen = (a: Activity) =>
    a.autoClassification === 'DISTRACTION_CANDIDATE' && a.userClassification === null
  const alertRun: Activity[] | null = (() => {
    // 공부 세션 탭을 앞에 두고 다른 창에서 딴짓하는 경우도 모달을 띄워야 하므로,
    // 포커스/가시성은 따지지 않는다. 재알림 억제는 아래의 snoozed와 활동의 userClassification이 맡는다
    if (!alertCfg?.enabled || paused) return null
    const sorted = [...activities].sort((x, y) => x.startedAt.localeCompare(y.startedAt))
    const last = sorted.at(-1)
    if (!last || !isOpen(last)) return null
    if (nowMs - new Date(last.endedAt).getTime() > ALERT_STALE_MS) return null
    const run = [last]
    for (let i = sorted.length - 2; i >= 0; i--) {
      const prev = sorted[i]
      const gap = new Date(run[0].startedAt).getTime() - new Date(prev.endedAt).getTime()
      if (prev.appName !== last.appName || !isOpen(prev) || gap > ALERT_RUN_GAP_MS) break
      run.unshift(prev)
    }
    const startMs = new Date(run[0].startedAt).getTime()
    if ((nowMs - startMs) / 1000 < alertCfg.firstAlertSeconds) return null
    const at = snoozed[run[0].id]
    if (at !== undefined && nowMs - at < alertCfg.repeatAlertSeconds * 1000) return null
    return run
  })()
  const dismissAlert = () => {
    if (!alertRun) return
    const firstId = alertRun[0].id
    setSnoozed((m) => ({ ...m, [firstId]: nowMs }))
  }
  const alertActivity: Activity | null = alertRun
    ? {
        ...alertRun[alertRun.length - 1],
        id: alertRun[0].id,
        startedAt: alertRun[0].startedAt,
        durationSeconds: alertRun.reduce((sum, a) => sum + a.durationSeconds, 0),
      }
    : null
  async function classifyRun(group: Activity[], classification: Classification) {
    setBusy(true)
    try {
      await Promise.all(
        group.map((a) => updateActivity(id, a.id, { classification })),
      )
      await refresh()
      setSnoozed((m) => ({ ...m, [group[0].id]: nowMs }))
      setError(null)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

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
          {/* 롱 폴링이 살아 있으면 "실시간 연결됨", 끊기면 폴링으로 돌아가며 "재연결 중…" */}
          <span title="세션 상태를 서버와 맞추고 있어요">
            {rtOnline || !REALTIME_ENABLED ? '실시간 연결됨' : '재연결 중…'}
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
              onClick={() => setEndAsk(Date.now())}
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
          {distRuns.length === 0 ? (
            <p className={styles.empty}>아직 딴짓이 없어요. 잘하고 있어요!</p>
          ) : (
            <ul className={styles.dist}>
              {distRuns.map((run) => {
                const first = run[0]
                const seconds = run.reduce((sum, a) => sum + a.durationSeconds, 0)
                const apps = [...new Set(run.map((a) => a.appName))].join(' · ')
                return (
                  <li key={first.id}>
                    <span className={styles.distTime}>
                      {formatHM(new Date(first.startedAt).getTime())}
                    </span>
                    <span className={styles.distApps}>{apps}</span>
                    <span className={styles.distDur}>{formatKoreanDuration(seconds)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      {/* 실제 딴짓 알림: Helper가 감지한 딴짓 흐름을 공부 화면 위에 모달로 띄운다 */}
      {alertActivity && alertRun && (
        <DistractionAlert
          activity={alertActivity}
          now={nowMs}
          busy={busy}
          onFocus={() => void classifyRun(alertRun, 'DISTRACTION_CANDIDATE')}
          onStudy={() => void classifyRun(alertRun, 'STUDY_ESTIMATED')}
          onBreak={() => {
            dismissAlert()
            void run(pauseSession)
          }}
          onLater={dismissAlert}
        />
      )}

      {/* "공부 끝내기"를 눌렀을 때의 확인 팝업. 사용자가 버튼을 누른 시각을 기준으로 끝 시각을 맞춘다 */}
      {endAsk !== null && (
        <ConfirmEndDialog
          busy={busy}
          onCancel={() => setEndAsk(null)}
          onConfirm={() => void confirmEnd(endAsk)}
        />
      )}

      {/* 설정의 "알림 미리보기" 버튼으로 띄우는 예시. 서버에는 아무것도 저장하지 않는다 */}
      {preview && (
        <DistractionAlert
          preview
          activity={{
            id: -1,
            eventId: 'preview',
            appId: 'steam',
            appName: 'Steam',
            startedAt: new Date(
              nowMs - (alertCfg?.firstAlertSeconds ?? 30) * 1000,
            ).toISOString(),
            endedAt: new Date(nowMs).toISOString(),
            durationSeconds: alertCfg?.firstAlertSeconds ?? 30,
            autoClassification: 'DISTRACTION_CANDIDATE',
            userClassification: null,
            effectiveClassification: 'DISTRACTION_CANDIDATE',
            reason: `${studyTypeLabel[session.studyType]} 공부에서 AI가 딴짓으로 판단한 프로그램이에요`,
            version: 0,
            distractionReason: null,
            customReason: null,
            episodeId: null,
          }}
          now={nowMs}
          busy={false}
          onFocus={() => setPreview(false)}
          onStudy={() => setPreview(false)}
          onBreak={() => setPreview(false)}
          onLater={() => setPreview(false)}
        />
      )}
    </div>
  )
}
