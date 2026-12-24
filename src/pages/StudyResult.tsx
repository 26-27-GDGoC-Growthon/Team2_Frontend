import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { getActivities, getSession, updateSession } from '../api/study'
import ActivityTimeline from '../components/ActivityTimeline'
import { useAuthStore } from '../stores/authStore'
import type { Activity, Classification, StudySession } from '../types'
import { formatHM, formatHMS, formatKoreanDuration, studyTypeText } from '../utils/format'
import styles from './StudyResult.module.css'

const CLS_LABEL: Record<Classification, string> = {
  STUDY_ESTIMATED: '공부 추정',
  DISTRACTION_CANDIDATE: '딴짓 후보',
  UNKNOWN: '확인 필요',
  BREAK: '휴식',
}
const CLS_DOT: Record<Classification, string> = {
  STUDY_ESTIMATED: 'var(--cls-study)',
  DISTRACTION_CANDIDATE: 'var(--cls-distraction)',
  UNKNOWN: 'var(--cls-check)',
  BREAK: 'var(--cls-break)',
}

// Step 2.7 placeholder를 Demo 기준 결과 화면으로 교체.
// Demo의 결과 화면이 AI 분류 결과를 보여 주는 핵심 지면이라서 그 구성을 거의 그대로 가져왔다.
// 간소판과의 차이는 "시간순 기록" 병합+흐름 묶기와 세밀한 시간 척도 타임라인을 생략한 것뿐.
// Step 3.x에서 그 두 가지를 Demo와 똑같이 보강.
export default function StudyResult() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const id = Number(sessionId)
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)

  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [memo, setMemo] = useState<string | null>(null)
  const [memoState, setMemoState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [s, a] = await Promise.all([getSession(id), getActivities(id)])
    setSession(s)
    setMemo((m) => m ?? s.memo ?? '')
    setActivities(a)
  }, [id])

  useEffect(() => {
    if (!id || Number.isNaN(id)) {
      setError('잘못된 세션 번호예요.')
      return
    }
    load().catch((err) => {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setError('세션을 찾을 수 없어요.')
      } else {
        setError('결과를 불러올 수 없어요.')
      }
    })
  }, [id, load])

  // 소감을 적으면 900ms 디바운스로 자동 저장(완료 버튼을 안 눌러도 유지되게).
  // Demo의 "저장하는 중 / 저장했어요" 상태 표시도 그대로.
  useEffect(() => {
    if (memo === null || !session) return
    if (memo.trim() === (session.memo ?? '').trim()) return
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

  // 분류별 합계. 활동 리스트를 한 번만 돌면서 누적.
  const totals = useMemo(() => {
    const t: Record<Classification, number> = {
      STUDY_ESTIMATED: 0,
      DISTRACTION_CANDIDATE: 0,
      UNKNOWN: 0,
      BREAK: 0,
    }
    activities.forEach((a) => {
      t[a.effectiveClassification] += a.durationSeconds
    })
    return t
  }, [activities])

  // 프로그램별 사용 시간. 휴식은 특정 앱이 아니라 자리를 비운 상태라 제외.
  const usage = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of activities) {
      if (a.effectiveClassification === 'BREAK') continue
      m.set(a.appName, (m.get(a.appName) ?? 0) + a.durationSeconds)
    }
    return [...m.entries()].sort((x, y) => y[1] - x[1])
  }, [activities])

  async function handleComplete() {
    setBusy(true)
    try {
      if (memo !== null && memo.trim() !== (session?.memo ?? '').trim()) {
        await updateSession(id, { memo })
      }
      // History 화면은 Step 2.9에서 추가 예정. 그 전까진 대시보드로.
      navigate('/dashboard')
    } catch {
      setError('소감을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
      setBusy(false)
    }
  }

  if (error) {
    return (
      <div className={styles.page}>
        <p className={styles.error}>{error}</p>
        <Link to="/dashboard">← 대시보드로</Link>
      </div>
    )
  }
  if (!session) {
    return (
      <div className={styles.page}>
        <p>불러오는 중…</p>
      </div>
    )
  }

  const recorded =
    totals.STUDY_ESTIMATED + totals.DISTRACTION_CANDIDATE + totals.UNKNOWN + totals.BREAK
  const studyEligible =
    totals.STUDY_ESTIMATED + totals.DISTRACTION_CANDIDATE + totals.UNKNOWN
  const studyRatio =
    studyEligible > 0 ? Math.round((totals.STUDY_ESTIMATED / studyEligible) * 100) : 0
  const distractionCount = activities.filter(
    (a) => a.effectiveClassification === 'DISTRACTION_CANDIDATE',
  ).length
  const confirmedCount = activities.filter((a) => a.userClassification !== null).length
  const usageTotal = usage.reduce((acc, [, s]) => acc + s, 0)
  const usageMax = usage[0]?.[1] ?? 1
  const start = new Date(session.startedAt).getTime()

  return (
    <div className={styles.page}>
      {/* 히어로: Demo의 "수고했어요, 닉네임님" 그대로 */}
      <section className={styles.hero} aria-label="공부 결과">
        <div className={styles.savedTag}>✓ 기록은 자동으로 저장됐어요</div>
        <h1 className={styles.title}>
          수고했어요, {user?.nickname ?? user?.name ?? '당신'}님
        </h1>
        <p className={styles.lead}>
          {studyTypeText(session.studyType)} + {session.goal} + {formatHM(start)}부터{' '}
          {formatKoreanDuration(studyEligible)}
        </p>
        <div className={styles.heroStats}>
          <div>
            <div className={styles.heroLabel}>기록한 시간</div>
            <div className={styles.heroValue}>{formatKoreanDuration(studyEligible)}</div>
          </div>
          {activities.length > 0 && (
            <>
              <div>
                <div className={styles.heroLabel}>진짜 공부</div>
                <div className={`${styles.heroValue} ${styles.heroValueGreen}`}>
                  {formatKoreanDuration(totals.STUDY_ESTIMATED)}
                </div>
              </div>
              <div>
                <div className={styles.heroLabel}>딴짓</div>
                <div className={styles.heroValue}>{distractionCount}번</div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* 한 줄 소감(자동 저장). Demo와 동일 */}
      <section className={styles.memoCard} aria-label="한 줄 소감">
        <h2 className={styles.memoTitle}>
          한 줄 소감 <span className={styles.memoHint}>선택 + 적으면 자동으로 저장돼요</span>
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
          {memoState === 'saving' ? '저장하는 중…' : memoState === 'saved' ? '저장했어요' : ''}
        </div>
      </section>

      {activities.length > 0 && (
        <>
          {/* 공부 구성: 비율 바 + 범례 */}
          <section className={styles.section}>
            <div className={styles.head}>
              <h2 className={styles.h2}>공부 구성</h2>
              <span className={styles.meta}>
                총 {formatKoreanDuration(recorded)} + 공부 비율 {studyRatio}%
              </span>
            </div>
            <ActivityTimeline activities={activities} totalSeconds={recorded} />
            <div className={styles.legend}>
              {(
                [
                  'STUDY_ESTIMATED',
                  'DISTRACTION_CANDIDATE',
                  'UNKNOWN',
                  'BREAK',
                ] as Classification[]
              ).map((c) => (
                <span key={c} className={styles.legendItem}>
                  <span className={styles.sw} style={{ background: CLS_DOT[c] }} />
                  {CLS_LABEL[c]} {formatKoreanDuration(totals[c])}
                </span>
              ))}
            </div>
          </section>

          {/* 시간순 기록. 간소판: 활동 리스트 그대로 나열(병합+흐름 묶기는 Step 3.x) */}
          <section className={styles.section}>
            <div className={styles.head}>
              <h2 className={styles.h2}>시간순 기록</h2>
              {confirmedCount > 0 && (
                <span className={styles.meta}>직접 확인 {confirmedCount}건</span>
              )}
            </div>
            <div className={styles.list}>
              {activities.map((a) => {
                const s = new Date(a.startedAt).getTime()
                const e = new Date(a.endedAt).getTime()
                return (
                  <div key={a.id} className={styles.item}>
                    <span className={styles.time}>
                      {formatHMS(s)}~{formatHMS(e)}
                    </span>
                    <span
                      className={styles.dot}
                      style={{ background: CLS_DOT[a.effectiveClassification] }}
                    />
                    <span className={styles.app}>
                      {a.appName}
                      {a.userClassification !== null && (
                        <span className={styles.confirmed} title="직접 확인함">
                          ✓
                        </span>
                      )}
                    </span>
                    <span className={styles.dur}>
                      {formatKoreanDuration(a.durationSeconds)}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          {/* 프로그램별 사용 시간: 상위 6개 막대 */}
          <section className={styles.section}>
            <h2 className={styles.h2}>프로그램별 사용 시간</h2>
            <div className={styles.usage}>
              {usage.slice(0, 6).map(([name, sec], i) => (
                <div key={name} className={styles.usageRow}>
                  <span className={styles.usageName}>{name}</span>
                  <div className={styles.track}>
                    <div
                      className={i === 0 ? `${styles.fill} ${styles.fillTop}` : styles.fill}
                      style={{ width: `${(sec / usageMax) * 100}%` }}
                    />
                  </div>
                  <span className={styles.usageTime}>{formatKoreanDuration(sec)}</span>
                  <span className={styles.usagePct}>
                    {Math.round((sec / usageTotal) * 100)}%
                  </span>
                </div>
              ))}
            </div>
            <p className={styles.note}>
              합계 {formatKoreanDuration(usageTotal)} + 휴식{' '}
              {formatKoreanDuration(totals.BREAK)} 제외
            </p>
          </section>
        </>
      )}

      <div className={styles.save}>
        <button className={styles.saveBtn} disabled={busy} onClick={() => void handleComplete()}>
          ✓ 완료
        </button>
      </div>
    </div>
  )
}
