import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import {
  endSession,
  getActivities,
  getSession,
  pauseSession,
  resumeSession,
} from '../api/study'
import { useSessionStore } from '../stores/sessionStore'
import { useElapsed } from '../hooks/useElapsed'
import type { Activity, ApiError, Classification, StudySession } from '../types'
import styles from './StudySession.module.css'

// 분류별 표시 레이블. 색상 자체는 index.css의 --cls-* 변수에서 data 속성으로 분기한다.
const CLASSIFICATION_LABEL: Record<Classification, string> = {
  STUDY_ESTIMATED: '공부',
  DISTRACTION_CANDIDATE: '딴짓',
  UNKNOWN: '확인 필요',
  BREAK: '휴식',
}

// mm:ss 또는 h:mm:ss. 한 시간을 넘어가면 시간 자릿수를 붙인다.
function formatSeconds(total: number): string {
  const s = total % 60
  const m = Math.floor(total / 60) % 60
  const h = Math.floor(total / 3600)
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

// 공부 진행 화면. Step 2.6의 placeholder를 본격 구현으로 교체한 것.
// 서버 상태는 3초 폴링으로 받아 오고, 화면 숫자는 1초 타이머(useElapsed)로 부드럽게 흐르게 한다.
// 세션이 COMPLETED가 되면 자동으로 결과 화면으로 이동한다(사용자가 다른 창에서 끝낸 경우 포함).
export default function StudySession() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const storeSession = useSessionStore((s) => s.session)
  const setSession = useSessionStore((s) => s.setSession)

  // 스토어에 같은 세션이 들어있으면 그대로 초기값으로 쓰고, 아니면 서버 응답을 기다린다(새로고침+외부 진입 포함).
  const [session, setLocal] = useState<StudySession | null>(
    storeSession?.id === Number(sessionId) ? storeSession : null,
  )
  const [activities, setActivities] = useState<Activity[]>([])
  const [error, setError] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState(false)

  const id = Number(sessionId)

  // 세션 + 활동 동시 폴링. 처음 진입하자마자 한 번 돌고, 이후 3초마다.
  useEffect(() => {
    if (!id || Number.isNaN(id)) return
    let stopped = false

    async function tick() {
      try {
        const [sess, acts] = await Promise.all([getSession(id), getActivities(id)])
        if (stopped) return
        setLocal(sess)
        setSession(sess)
        setActivities(acts)
        setError(null)
        if (sess.status === 'COMPLETED') {
          navigate(`/study/result/${sess.id}`, { replace: true })
        }
      } catch (err) {
        if (stopped) return
        // 404/401 정도만 문구로. 일시적 네트워크 끊김은 다음 주기에 자동 재시도되므로 조용히 둔다.
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setError('세션을 찾을 수 없어요.')
        }
      }
    }

    tick()
    const int = setInterval(tick, 3000)
    return () => {
      stopped = true
      clearInterval(int)
    }
  }, [id, navigate, setSession])

  // 타이머: 세션 시작 시각부터 지금까지. 휴식 중이면 멈춘다.
  const startedAtMs = session ? new Date(session.startedAt).getTime() : Date.now()
  const paused = session?.status === 'PAUSED'
  const elapsed = useElapsed(startedAtMs, paused)

  // 휴식/재개/종료 공통 핸들러. 응답으로 받은 세션을 바로 반영해 UI 지연을 줄인다.
  async function handleAction(action: 'pause' | 'resume' | 'end') {
    if (!session || actionBusy) return
    setActionBusy(true)
    try {
      const fn =
        action === 'pause' ? pauseSession : action === 'resume' ? resumeSession : endSession
      const next = await fn(session.id)
      setLocal(next)
      setSession(next)
      if (action === 'end') {
        navigate(`/study/result/${next.id}`, { replace: true })
      }
    } catch (err) {
      if (axios.isAxiosError<ApiError>(err) && err.response?.data?.message) {
        setError(err.response.data.message)
      } else {
        setError('잠시 뒤 다시 시도해 주세요.')
      }
    } finally {
      setActionBusy(false)
    }
  }

  // 아직 세션 데이터가 들어오지 않은 첫 로딩
  if (!session) {
    return (
      <div className={styles.page}>
        <p className={styles.loading}>세션 정보를 불러오는 중…</p>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.subtle}>오늘의 목표</p>
        <h1 className={styles.goal}>{session.goal}</h1>
      </header>

      {/* 타이머 카드: 상태 배지 + 큰 숫자 + 액션 버튼 세 개 */}
      <section
        className={paused ? `${styles.timerCard} ${styles.timerPaused}` : styles.timerCard}
      >
        <div className={styles.timerBadge}>{paused ? '휴식 중' : '공부 중'}</div>
        <div className={styles.timerValue}>{formatSeconds(elapsed)}</div>
        <div className={styles.timerActions}>
          {paused ? (
            <button
              type="button"
              className={styles.primary}
              onClick={() => handleAction('resume')}
              disabled={actionBusy}
            >
              다시 시작
            </button>
          ) : (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => handleAction('pause')}
              disabled={actionBusy}
            >
              휴식
            </button>
          )}
          <button
            type="button"
            className={styles.danger}
            onClick={() => handleAction('end')}
            disabled={actionBusy}
          >
            공부 종료
          </button>
        </div>
      </section>

      {error && <p className={styles.error}>{error}</p>}

      {/* 활동 리스트: 최신이 위로 오도록 뒤집어 보여 준다 */}
      <section className={styles.activities}>
        <h2 className={styles.sectionTitle}>활동 기록</h2>
        {activities.length === 0 ? (
          <p className={styles.empty}>
            아직 기록이 없어요. Helper가 켜져 있는지 확인해 주세요.
          </p>
        ) : (
          <ul className={styles.list}>
            {[...activities].reverse().map((a) => (
              <li key={a.id} className={styles.row}>
                <span className={styles.chip} data-cls={a.effectiveClassification}>
                  {CLASSIFICATION_LABEL[a.effectiveClassification]}
                </span>
                <span className={styles.appName}>{a.appName}</span>
                <span className={styles.duration}>{formatSeconds(a.durationSeconds)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
