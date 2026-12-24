import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import { getActivities, getSession, updateSession } from '../api/study'
import ActivityTimeline from '../components/ActivityTimeline'
import type { Activity, Classification, StudySession } from '../types'
import { formatHM, formatHMS, formatKoreanDuration, studyTypeText } from '../utils/format'
import styles from './SessionDetail.module.css'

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

// 지난 세션 상세. StudyResult와 분석 구성은 같다. 다른 점:
// - 자동 저장 안내 대신 날짜+목표를 크게
// - 완료 버튼 대신 "기록으로 돌아가기"
// - 진행 중 세션이면 상세 분석 대신 안내만
// 공통 컴포넌트로 분리해도 좋지만 간소판에선 두 화면이 서로 다른 흐름을 가지므로
// 각자 파일에서 유지(Step 3.x에서 ResultView 공용 컴포넌트로 묶는 리팩터링 여지).
export default function SessionDetail() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const id = Number(sessionId)

  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [memo, setMemo] = useState<string | null>(null)
  const [memoState, setMemoState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)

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
        setError('상세를 불러올 수 없어요.')
      }
    })
  }, [id, load])

  // 지난 기록의 소감도 그 자리에서 고칠 수 있게. 결과 화면과 같은 900ms 디바운스.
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

  const usage = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of activities) {
      if (a.effectiveClassification === 'BREAK') continue
      m.set(a.appName, (m.get(a.appName) ?? 0) + a.durationSeconds)
    }
    return [...m.entries()].sort((x, y) => y[1] - x[1])
  }, [activities])

  if (error) {
    return (
      <div className={styles.page}>
        <nav className={styles.breadcrumb}>
          <Link to="/history">← 공부 기록</Link>
        </nav>
        <p className={styles.error}>{error}</p>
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
  const start = new Date(session.startedAt)
  const dateLabel = `${start.getFullYear()}.${String(start.getMonth() + 1).padStart(
    2,
    '0',
  )}.${String(start.getDate()).padStart(2, '0')}`

  return (
    <div className={styles.page}>
      <nav className={styles.breadcrumb}>
        <Link to="/history">← 공부 기록</Link>
      </nav>

      {/* 헤더: 날짜+유형+목표를 크게 */}
      <section className={styles.header}>
        <p className={styles.date}>
          {dateLabel} + {formatHM(start.getTime())} 시작
        </p>
        <h1 className={styles.title}>{session.goal}</h1>
        <p className={styles.sub}>
          {studyTypeText(session.studyType)}
       {session.status !== 'COMPLETED' && <span className={styles.active}> + 진행 중</span>}
        </p>
      </section>

  {session.status !== 'COMPLETED' ? (
        <section className={styles.notice}>
          진행 중인 세션이에요. 상세 분석은 세션을 종료한 뒤 볼 수 있어요.
        </section>
      ) : (
        activities.length > 0 && (
          <>
            {/* 요약 3지표 */}
            <section className={styles.stats}>
              <div>
                <div className={styles.statLabel}>기록한 시간</div>
                <div className={styles.statValue}>{formatKoreanDuration(studyEligible)}</div>
              </div>
              <div>
                <div className={styles.statLabel}>진짜 공부</div>
                <div className={`${styles.statValue} ${styles.statGreen}`}>
                  {formatKoreanDuration(totals.STUDY_ESTIMATED)}
                </div>
              </div>
              <div>
                <div className={styles.statLabel}>딴짓</div>
                <div className={styles.statValue}>{distractionCount}번</div>
              </div>
            </section>

            {/* 공부 구성 */}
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

            {/* 시간순 기록 */}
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

            {/* 프로그램별 사용 시간 */}
            {usage.length > 0 && (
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
            )}
          </>
        )
      )}

      {/* 소감(수정 가능) */}
      <section className={styles.memoCard} aria-label="한 줄 소감">
        <h2 className={styles.memoTitle}>
          한 줄 소감 <span className={styles.memoHint}>고치면 자동으로 저장돼요</span>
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

      <div className={styles.foot}>
        <Link to="/history" className={styles.back}>
          ← 공부 기록으로
        </Link>
      </div>
    </div>
  )
}
