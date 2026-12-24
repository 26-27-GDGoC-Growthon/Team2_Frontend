import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import bookOpen from '../assets/icons/book-open-white.svg'
import circleQuestion from '../assets/icons/circle-question.svg'
import laptop from '../assets/icons/laptop.svg'
import playWhite from '../assets/icons/play-white.svg'
import shuffle from '../assets/icons/shuffle-dark.svg'
import stopDark from '../assets/icons/stop-dark.svg'
import { errorMessage } from '../api/client'
import {
  endSession as endSessionApi,
  getActiveSession,
  getActivities,
} from '../api/study'
import ui from '../components/ui.module.css'
import { useElapsed } from '../hooks/useElapsed'
import { useHelperStatus } from '../hooks/useHelperStatus'
import type { Activity, StudySession } from '../types'
import { formatHMS, formatKoreanDuration, studyTypeLabel } from '../utils/format'
import { RECOVERY_SEEN_KEY } from '../utils/recovery'
import styles from './SessionRecovery.module.css'

const hm = (iso: string) => formatHMS(new Date(iso).getTime())
const rangeOf = (a: Activity) =>
  a.endedAt ? `${hm(a.startedAt)}~${hm(a.endedAt)}` : hm(a.startedAt)

export default function SessionRecovery() {
  const helper = useHelperStatus()
  const navigate = useNavigate()
  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const elapsed = useElapsed(session)

  useEffect(() => {
    sessionStorage.setItem(RECOVERY_SEEN_KEY, '1')
    let cancelled = false
    async function load() {
      try {
        const s = await getActiveSession()
        // 진행 중인 세션이 없으면 아래에서 대시보드로 돌려보낸다
        if (!s) {
          if (!cancelled) setLoaded(true)
          return
        }
        const a = await getActivities(s.id)
        if (!cancelled) {
          setSession(s)
          setActivities(a)
        }
      } catch (e) {
        if (!cancelled) setError(errorMessage(e))
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const view = useMemo(() => {
    const sum = (c: Activity['effectiveClassification']) =>
      activities
        .filter((a) => a.effectiveClassification === c)
        .reduce((acc, a) => acc + a.durationSeconds, 0)
    const study = sum('STUDY_ESTIMATED')
    const dist = sum('DISTRACTION_CANDIDATE')

    // 기록이 없는 구간(Helper가 관찰하지 못한 시간): 세션 시작~현재 사이에서 활동이 덮지 못한 곳
    const t0 = session ? new Date(session.startedAt).getTime() : 0
    const t1 = session ? new Date(session.serverTime).getTime() : 0
    const gaps: { from: number; to: number }[] = []
    let cursor = t0
    for (const a of [...activities].sort(
      (x, y) => +new Date(x.startedAt) - +new Date(y.startedAt),
    )) {
      const s = new Date(a.startedAt).getTime()
      if (s - cursor > 60_000) gaps.push({ from: cursor, to: s })
      cursor = Math.max(cursor, new Date(a.endedAt).getTime())
    }
    if (session?.status === 'RUNNING' && t1 - cursor > 60_000)
      gaps.push({ from: cursor, to: t1 })
    const biggestGap =
      gaps.sort((x, y) => y.to - y.from - (x.to - x.from))[0] ?? null

    const longest = (c: Activity['effectiveClassification']) =>
      activities
        .filter((a) => a.effectiveClassification === c)
        .sort((x, y) => y.durationSeconds - x.durationSeconds)[0] ?? null
    const studyApps = [
      ...new Set(
        activities
          .filter((a) => a.effectiveClassification === 'STUDY_ESTIMATED')
          .sort((x, y) => y.durationSeconds - x.durationSeconds)
          .map((a) => a.appName),
      ),
    ].slice(0, 2)

    return {
      study,
      dist,
      biggestGap,
      bigDist: longest('DISTRACTION_CANDIDATE'),
      studyApps,
    }
  }, [activities, session])

  async function handleEnd() {
    if (!session || !window.confirm('공부를 종료하고 결과를 볼까요?')) return
    setBusy(true)
    try {
      await endSessionApi(session.id)
      navigate(`/study/result/${session.id}`, { replace: true })
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  if (!loaded) return <p style={{ padding: 40 }}>불러오는 중…</p>
  if (!session)
    return error ? (
      <p className={ui.error} style={{ margin: 40 }}>
        {error}
      </p>
    ) : (
      <Navigate to="/dashboard" replace />
    )

  const paused = session.status === 'PAUSED'
  const work = elapsed.studySeconds
  const unobserved = Math.max(0, work - view.study - view.dist)
  const rest = Math.max(0, work - view.study)
  const hasActivities = activities.length > 0
  const started = new Date(session.startedAt)
  const nowLabel = new Date().toLocaleString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })

  const restParts = [
    view.dist > 0 ? `딴짓 후보 ${formatKoreanDuration(view.dist)}` : null,
    unobserved > 0 ? `기록이 없는 ${formatKoreanDuration(unobserved)}` : null,
  ].filter(Boolean)
  const restText =
    rest > 0 && restParts.length > 0
      ? `나머지 ${formatKoreanDuration(rest)}은 ${restParts.join('과 ')}이에요.`
      : rest > 0
        ? `나머지 ${formatKoreanDuration(rest)}은 아직 분류되지 않았어요.`
        : ''
  const breakText =
    elapsed.breakSeconds > 0
      ? `휴식은 ${formatKoreanDuration(elapsed.breakSeconds)}이었어요.`
      : '휴식은 없었어요.'

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span />
        <span className={styles.now}>{nowLabel}</span>
      </header>

      <main className={styles.wrap}>
        <div className={`${styles.live} ${paused ? styles.paused : ''}`}>
          <span className={styles.dot} />
          {formatKoreanDuration(elapsed.studySeconds + elapsed.breakSeconds)}째{' '}
          {paused ? '휴식 중' : '진행 중'}
        </div>
        <h1 className={styles.title}>진행 중인 공부가 있어요</h1>
        <p className={styles.subject}>
          {studyTypeLabel[session.studyType]} · {session.goal} ·{' '}
          {formatHMS(started.getTime())} 시작
        </p>

        <section className={styles.summary} aria-label="지금까지 정리된 기록">
          <div className={styles.sumLabel}>
            지금까지 정리된 기록 · {formatHMS(started.getTime())}~
            {formatHMS(new Date(session.serverTime).getTime())}
          </div>
          {hasActivities ? (
            <>
              <h2 className={styles.headline}>
                {formatKoreanDuration(work)} 중{' '}
                {formatKoreanDuration(view.study)}을 공부시간으로 저장했어요
              </h2>
              <p className={styles.rest}>
                {[restText, breakText].filter(Boolean).join(' ')}
              </p>
            </>
          ) : (
            <>
              <h2 className={styles.headline}>
                {formatKoreanDuration(work)} 동안 진행했어요
              </h2>
              <p className={styles.rest}>
                활동 기록이 없어 공부, 딴짓을 나누지 못했어요. {breakText}
              </p>
            </>
          )}

          {hasActivities && (
            <div className={styles.list}>
              <div className={styles.item}>
                <span className={`${styles.icon} ${styles.iconStudy}`}>
                  <img src={bookOpen} alt="" width={15} />
                </span>
                <div>
                  <div className={styles.itemTitle}>공부 추정</div>
                  <div className={styles.itemDesc}>
                    {view.studyApps.length > 0
                      ? `${view.studyApps.join('와 ')}에서 공부를 이어갔어요.`
                      : '아직 공부로 분류된 활동이 없어요.'}
                  </div>
                </div>
                <span className={styles.itemTime}>
                  {formatKoreanDuration(view.study)}
                </span>
              </div>
              <div className={styles.item}>
                <span className={`${styles.icon} ${styles.iconDist}`}>
                  <img src={shuffle} alt="" width={13} />
                </span>
                <div>
                  <div className={styles.itemTitle}>딴짓 후보</div>
                  <div className={styles.itemDesc}>
                    {view.bigDist ? (
                      <>
                        <b>{rangeOf(view.bigDist)}</b>에 {view.bigDist.appName}
                        이 열려 있었어요. 공부였는지 직접 확인해 주세요.
                      </>
                    ) : (
                      '딴짓 후보로 잡힌 구간이 없어요.'
                    )}
                  </div>
                </div>
                <span className={styles.itemTime}>
                  {formatKoreanDuration(view.dist)}
                </span>
              </div>
              <div className={styles.item}>
                <span className={`${styles.icon} ${styles.iconUnknown}`}>
                  <img src={circleQuestion} alt="" width={13} />
                </span>
                <div>
                  <div className={styles.itemTitle}>기록 없음</div>
                  <div className={styles.itemDesc}>
                    {view.biggestGap ? (
                      <>
                        <b>
                          {formatHMS(view.biggestGap.from)}~
                          {formatHMS(view.biggestGap.to)}
                        </b>
                        에는 활동 기록이 없어요.
                      </>
                    ) : (
                      '기록이 비어 있는 구간이 없어요.'
                    )}
                  </div>
                </div>
                <span className={styles.itemTime}>
                  {formatKoreanDuration(unobserved)}
                </span>
              </div>
            </div>
          )}
        </section>

        <div className={styles.bottom}>
          <section aria-label="기기 연결">
            <h2 className={styles.h2}>기기 연결</h2>
            <div className={styles.device}>
              <img src={laptop} alt="" width={19} />
              <div>
                {helper.connected
                  ? `${helper.connected.deviceName} 연결됨`
                  : '연결된 기기 없음'}
              </div>
              <Link to="/devices" className={styles.reconnect}>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 13 13"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M11 6.5A4.5 4.5 0 1 1 9.7 3.3M11 1.5v2.5H8.5"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {helper.connected ? '기기 관리' : 'Helper 다시 연결'}
              </Link>
            </div>
          </section>
          <div className={styles.actions}>
            <Link
              to={`/study/session/${session.id}`}
              className={`${styles.btn} ${styles.btnPrimary}`}
            >
              <img src={playWhite} alt="" width={10} />
              이어서 공부하기
            </Link>
            <button
              className={styles.btn}
              onClick={() => void handleEnd()}
              disabled={busy}
            >
              <img src={stopDark} alt="" width={10} />
              {busy ? '종료 중…' : '공부 종료하기'}
            </button>
            {error && (
              <p className={`${ui.error} ${styles.err}`} role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
