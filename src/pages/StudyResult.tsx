import { useEffect, useState, type ChangeEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { getActivities, getSession, updateSession } from '../api/study'
import { useAuthStore } from '../stores/authStore'
import type { Activity, StudySession } from '../types'
import ResultView from '../components/ResultView'
import { formatHM, formatKoreanDuration } from '../utils/format'
import styles from './StudyResult.module.css'
import Skeleton from '../components/Skeleton'
// 세션 완료 직후 화면. 축하 히어로 + 공용 ResultView + 자동저장 메모 + 하단 액션.
// 분류 집계+시간순+프로그램별 섹션은 ResultView로 이동(SessionDetail과 공유).

export default function StudyResult() {
  const params = useParams<{ sessionId: string }>()
  // API가 number id를 받으므로 변환. 숫자가 아니면 로드하지 않는다.
  const sessionId = params.sessionId ? Number(params.sessionId) : NaN

  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)

  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [memo, setMemo] = useState('')
  const [memoStatus, setMemoStatus] =
    useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)

  // 세션 메타와 활동 로그를 동시에 로드. 둘 중 하나 실패해도 공통 에러 표시.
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
          setError('결과를 불러올 수 없어요.')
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

  // textarea 변경: 값 반영과 동시에 saving 상태를 세팅(렌더 외부 이벤트 핸들러).
  function handleMemoChange(e: ChangeEvent<HTMLTextAreaElement>) {
    setMemo(e.target.value)
    setMemoStatus('saving')
  }

  if (error) return <div className={styles.loading}>{error}</div>
  if (!session) {
  return (
    <div className={styles.page}>
      <div className={styles.skeletonHero}>
        <Skeleton width="60%" height={24} />
        <Skeleton width="40%" height={14} />
      </div>
      <div className={styles.skeletonStats}>
        <Skeleton height={92} />
        <Skeleton height={92} />
        <Skeleton height={92} />
      </div>
    </div>
  )
}

  // 전체 세션 길이. 완료 직후 화면이라 endedAt이 없으면 길이 0으로 둔다(Date.now 호출 회피).
  const startMs = new Date(session.startedAt).getTime()
  const endMs = session.endedAt ? new Date(session.endedAt).getTime() : startMs
  const totalSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000))

  return (
    <div className={styles.page}>
      {/* 히어로: 축하 메시지 + 시작 시각 + 전체 경과 */}
      <section className={styles.hero}>
        <h1 className={styles.heroTitle}>
          {user?.nickname ?? '당신'}, 오늘도 수고했어요!
        </h1>
        <p className={styles.heroLead}>
          {formatHM(startMs)}부터 {formatKoreanDuration(totalSeconds)} 동안 공부했어요.
        </p>
      </section>

      {/* 공용 분석 뷰: 3-stat / 분류 비율 / 시간순 / 프로그램별 */}
     <ResultView session={session} activities={activities} />

      {/* 자동저장 메모 */}
      <section className={styles.memo}>
        <div className={styles.memoHead}>
          <h2 className={styles.h2}>오늘의 메모</h2>
          <span className={styles.memoState} aria-live="polite">
            {memoStatus === 'saving' && '저장 중…'}
            {memoStatus === 'saved' && '저장됨'}
          </span>
        </div>
        <textarea
          className={styles.memoInput}
          value={memo}
          onChange={handleMemoChange}
          placeholder="오늘의 공부에서 느낀 점이나 다음에 할 일을 적어 보세요."
          rows={5}
        />
      </section>

      {/* 하단 액션: 보조 + 주 버튼 */}
      <div className={styles.actions}>
        <button
          className={styles.secondary}
          onClick={() => navigate('/history')}
          type="button"
        >
          공부 기록 보기
        </button>
        <button
          className={styles.primary}
          onClick={() => navigate('/dashboard')}
          type="button"
        >
          대시보드로
        </button>
      </div>
    </div>
  )
}
