import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import check from '../assets/icons/check.svg'
import { errorMessage } from '../api/client'
import { getActivities, getSession, updateSession } from '../api/study'
import ui from '../components/ui.module.css'
import { useAuthStore } from '../stores/authStore'
import type { Activity, Classification, StudySession } from '../types'
import Hero from './StudyResult/Hero'
import Composition, { type Part } from './StudyResult/Composition'
import TimelineList from './StudyResult/TimelineList'
import Usage from './StudyResult/Usage'
import { DOT } from './StudyResult/types'
import styles from './StudyResult.module.css'

// 세션 완료 직후 화면. 데이터 로드와 소감 저장을 담당하고, 각 섹션은 하위 컴포넌트가 그린다
export default function StudyResult() {
  const id = Number(useParams().sessionId)
  const user = useAuthStore((s) => s.user)
  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [memo, setMemo] = useState<string | null>(null)
  const [memoState, setMemoState] =
    useState<'idle' | 'saving' | 'saved'>('idle')
  const navigate = useNavigate()

  const load = useCallback(async () => {
    const [s, a] = await Promise.all([getSession(id), getActivities(id)])
    setSession(s)
    setMemo((m) => m ?? s.memo ?? '')
    setActivities(a)
  }, [id])

  useEffect(() => {
    load().catch((e) => setError(errorMessage(e)))
  }, [load])

  // 소감 자동 저장
  useEffect(() => {
    if (memo === null || !session || memo.trim() === (session.memo ?? ''))
      return
    setMemoState('saving')
    const t = window.setTimeout(() => {
      updateSession(id, { memo })
        .then((u) => {
          setSession((cur) => (cur ? { ...cur, memo: u.memo } : cur))
          setMemoState('saved')
        })
        .catch(() => setMemoState('idle'))
    }, 900)
    return () => window.clearTimeout(t)
  }, [memo, session, id])

  async function saveAndLeave() {
    setBusy(true)
    try {
      if ((memo ?? '').trim() !== (session?.memo ?? ''))
        await updateSession(id, { memo: memo ?? '' })
      navigate('/history')
    } catch (e) {
      setError(`소감을 저장하지 못했어요. ${errorMessage(e)}`)
      setBusy(false)
    }
  }

  const breakdown = useMemo(() => {
    const sum = (c: Classification) =>
      activities
        .filter((a) => a.effectiveClassification === c)
        .reduce((acc, a) => acc + a.durationSeconds, 0)
    return {
      study: sum('STUDY_ESTIMATED'),
      distraction: sum('DISTRACTION_CANDIDATE'),
      brk: sum('BREAK'),
    }
  }, [activities])

  const usage = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of activities) {
      if (a.effectiveClassification === 'BREAK') continue
      m.set(a.appName, (m.get(a.appName) ?? 0) + a.durationSeconds)
    }
    return [...m.entries()].sort((x, y) => y[1] - x[1])
  }, [activities])

  if (error) return <p className={ui.error}>{error}</p>
  if (!session) return <p>불러오는 중…</p>

  const breakSec = breakdown.brk
  const parts: Part[] = [
    {
      key: 'study',
      label: '공부 추정',
      sec: breakdown.study,
      color: DOT.STUDY_ESTIMATED,
    },
    {
      key: 'dist',
      label: '딴짓 후보',
      sec: breakdown.distraction,
      color: DOT.DISTRACTION_CANDIDATE,
    },
    { key: 'break', label: '휴식', sec: breakSec, color: DOT.BREAK },
  ]
  const total = parts.reduce((acc, p) => acc + p.sec, 0)
  const ratio = total > 0 ? Math.round((breakdown.study / total) * 100) : 0
  const confirmed = activities.filter(
    (a) => a.userClassification !== null,
  ).length
  const distractionCount = activities.filter(
    (a) => a.effectiveClassification === 'DISTRACTION_CANDIDATE',
  ).length
  const start = new Date(session.startedAt).getTime()
  const end = session.endedAt ? new Date(session.endedAt).getTime() : start
  const recordedSec = Math.max(0, (end - start) / 1000 - breakSec)

  return (
    <>
      <Hero
        user={user}
        session={session}
        startMs={start}
        recordedSec={recordedSec}
        studySec={breakdown.study}
        distractionCount={distractionCount}
        hasActivities={activities.length > 0}
      />

      <section className={styles.memoCard} aria-label="한 줄 소감">
        <h2 className={styles.memoTitle}>
          한 줄 소감
          <span className={styles.memoHint}>
            선택, 적으면 자동으로 저장돼요
          </span>
        </h2>
        <textarea
          className={styles.memo}
          placeholder="아쉬운 점이나 다음에 할 일을 적어 보세요"
          aria-label="한 줄 소감"
          maxLength={1000}
          value={memo ?? ''}
          onChange={(e) => setMemo(e.target.value)}
        />
        <div className={styles.memoState} aria-live="polite">
          {memoState === 'saving'
            ? '저장하는 중…'
            : memoState === 'saved'
              ? '저장했어요'
              : ''}
        </div>
      </section>

      {activities.length > 0 && (
        <>
          <Composition
            activities={activities}
            startMs={start}
            endMs={end}
            parts={parts}
            total={total}
            ratio={ratio}
          />
          <TimelineList activities={activities} confirmed={confirmed} />
          <Usage usage={usage} breakSec={breakSec} />
        </>
      )}

      <div className={styles.save}>
        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}
        <button
          className={styles.saveBtn}
          disabled={busy}
          onClick={() => void saveAndLeave()}
        >
          <img src={check} alt="" width={11} />
          완료
        </button>
      </div>
    </>
  )
}
