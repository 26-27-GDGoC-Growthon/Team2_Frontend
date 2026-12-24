import { useEffect, useState, type ChangeEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { getActivities, getSession, updateSession } from '../api/study'
import type { Activity, StudySession } from '../types'
import ResultView from '../components/ResultView'
import { formatHM, formatKoreanDuration } from '../utils/format'
import styles from './SessionDetail.module.css'

// 세션 상세 화면. 메타 헤더(뒤로가기 + 제목 + 상태 뱃지) + 공용 ResultView +
// 자동저장 메모 + 상태별 액션. 분류 집계는 ResultView로 이동.

// 세션 상태 뱃지 라벨(SessionStatus와 매핑)
const STATUS_LABEL: Record<string, string> = {
  RUNNING: '진행 중',
  PAUSED: '일시정지',
  COMPLETED: '완료',
}

export default function SessionDetail() {
  const params = useParams<{ sessionId: string }>()
  // API가 number id를 받으므로 변환.
  const sessionId = params.sessionId ? Number(params.sessionId) : NaN

  const navigate = useNavigate()

  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [memo, setMemo] = useState('')
  const [memoStatus, setMemoStatus] =
    useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)

  // 세션 메타와 활동 로그 동시 로드. 둘 중 하나 실패해도 공통 에러 표시.
  useEffect(() => {
    if (Number.isNaN(sessionId)) return
    Promise.all([getSession(sessionId), getActivities(sessionId)])
      .then(([s, a]) => {
        setSession(s)
        setActivities(a)
        setMemo(s.memo ?? '')
      })
      .catch((err) => {
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setError('다시 로그인해 주세요.')
        } else {
          setError('세션을 불러올 수 없어요.')
        }
      })
  }, [sessionId])

  // 메모 자동저장: 1초 디바운스. onChange에서 saving 상태를 세팅하므로
  // effect는 저장 호출만 담당한다(set-state-in-effect 경고 회피).
  useEffect(() => {
    if (!session) return
    if (memo === (session.memo ?? '')) return
    const timer = setTimeout(() => {
      updateSession(session.id, { memo })
        .then(() => setMemoStatus('saved'))
        .catch(() => setMemoStatus('idle'))
    }, 1000)
    return () => clearTimeout(timer)
  }, [memo, session])

  // textarea 변경: 값 반영 + saving 상태 세팅(렌더 외부 이벤트 핸들러).
  function handleMemoChange(e: ChangeEvent<HTMLTextAreaElement>) {
    setMemo(e.target.value)
    setMemoStatus('saving')
  }

  if (error) return <div className={styles.loading}>{error}</div>
  if (!session) return <div className={styles.loading}>불러오는 중…</div>

  // 세션 길이. 진행 중(endedAt 없음)이면 길이 0으로 표시(Date.now 호출 회피).
  const startMs = new Date(session.startedAt).getTime()
  const endMs = session.endedAt ? new Date(session.endedAt).getTime() : startMs
  const totalSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000))

  const isRunning = session.status !== 'COMPLETED'

  return (
    <div className={styles.page}>
      {/* 헤더: 뒤로가기 + 제목+상태 + 메타 */}
      <header className={styles.header}>
        <button
          className={styles.back}
          onClick={() => navigate('/history')}
          type="button"
          aria-label="공부 기록으로 돌아가기"
        >
          ← 공부 기록
        </button>

        <div className={styles.titleRow}>
          <h1 className={styles.title}>{formatHM(startMs)} 세션</h1>
          <span className={styles.badge} data-status={session.status}>
            {STATUS_LABEL[session.status] ?? session.status}
          </span>
        </div>

        <p className={styles.meta}>
          {session.endedAt
            ? `${formatHM(startMs)}~${formatHM(endMs)} + ${formatKoreanDuration(totalSeconds)}`
            : `${formatHM(startMs)} 시작 + 아직 진행 중`}
        </p>
      </header>

      {/* 공용 분석 뷰: 3-stat / 분류 비율 / 시간순 / 프로그램별 */}
     <ResultView session={session} activities={activities} />

      {/* 자동저장 메모 */}
      <section className={styles.memo}>
        <div className={styles.memoHead}>
          <h2 className={styles.h2}>메모</h2>
          <span className={styles.memoState} aria-live="polite">
            {memoStatus === 'saving' && '저장 중…'}
            {memoStatus === 'saved' && '저장됨'}
          </span>
        </div>
        <textarea
          className={styles.memoInput}
          value={memo}
          onChange={handleMemoChange}
          placeholder="이 세션에 대한 메모를 적어 보세요."
          rows={5}
        />
      </section>

      {/* 하단 액션: 진행 중이면 이어서 공부하기 버튼 추가 */}
      <div className={styles.actions}>
        <button
          className={styles.secondary}
          onClick={() => navigate('/history')}
          type="button"
        >
          목록으로
        </button>
        {isRunning && (
          <button
            className={styles.primary}
            onClick={() => navigate(`/study/session/${session.id}`)}
            type="button"
          >
            이어서 공부하기
          </button>
        )}
      </div>
    </div>
  )
}
