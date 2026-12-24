import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import check from '../assets/icons/check.svg'
import circleCheck from '../assets/icons/circle-check.svg'
import { errorMessage } from '../api/client'
import { getSession, listActivities, updateSession } from '../api/study'
import ui from '../components/ui.module.css'
import { useElapsed } from '../hooks/useElapsed'
import { useAuthStore } from '../stores/authStore'
import type { Activity, Classification, StudySession } from '../types'
import {
  displayName,
  formatHMS,
  formatKoreanDuration,
  formatHM,
  formatPreciseDuration,
  studyTypeLabel,
} from '../utils/format'
import ActivityTimeline from '../components/ActivityTimeline'
import styles from './StudyResult.module.css'

const DOT: Record<Classification, string> = {
  STUDY_ESTIMATED: 'var(--cls-study)',
  DISTRACTION_CANDIDATE: 'var(--cls-distraction)',
  UNKNOWN: 'var(--cls-check)',
  BREAK: 'var(--cls-break)',
}

interface Row {
  key: number
  appName: string
  startMs: number
  endMs: number
  seconds: number
  cls: Classification
  confirmed: boolean
}

/** 시간순 기록: 15초 단위 기록이 줄줄이 늘어서지 않게 이어지는 같은 프로그램·같은 분류는 한 줄로 합친다. */
function mergeRows(list: Activity[]): Row[] {
  const rows: Row[] = []
  for (const a of list) {
    const startMs = new Date(a.startedAt).getTime()
    const endMs = new Date(a.endedAt).getTime()
    const last = rows[rows.length - 1]
    if (
      last &&
      last.appName === displayName(a) &&
      last.cls === a.effectiveClassification &&
      startMs - last.endMs <= 5000
    ) {
      last.endMs = Math.max(last.endMs, endMs)
      last.seconds += a.durationSeconds
      last.confirmed = last.confirmed || a.userClassification !== null
    } else {
      rows.push({
        key: a.id,
        appName: displayName(a),
        startMs,
        endMs,
        seconds: a.durationSeconds,
        cls: a.effectiveClassification,
        confirmed: a.userClassification !== null,
      })
    }
  }
  return rows
}

/** 짧은 구간이 여러 개 이어지는 부분(번갈아 쓰는 작업 흐름)을 한 줄로 접어 보여 주려는 묶음. 표시만 바꾸고 기록·분류는 그대로다. */
const FLOW_SHORT_SECONDS = 60
const FLOW_MIN_ROWS = 3
const FLOW_MAX_GAP_MS = 10_000

interface FlowRow {
  flow: true
  key: number
  startMs: number
  endMs: number
  seconds: number
  names: string[]
  rows: Row[]
  cls: Classification
}

function groupFlows(rows: Row[]): (Row | FlowRow)[] {
  const out: (Row | FlowRow)[] = []
  let run: Row[] = []
  const flush = () => {
    if (run.length >= FLOW_MIN_ROWS) {
      const bySec = new Map<Classification, number>()
      for (const r of run) bySec.set(r.cls, (bySec.get(r.cls) ?? 0) + r.seconds)
      const cls = [...bySec.entries()].sort((a, b) => b[1] - a[1])[0][0]
      const names = [...new Set(run.map((r) => r.appName))]
      out.push({
        flow: true,
        key: run[0].key,
        startMs: run[0].startMs,
        endMs: run[run.length - 1].endMs,
        seconds: run.reduce((sum, r) => sum + r.seconds, 0),
        names,
        rows: run,
        cls,
      })
    } else out.push(...run)
    run = []
  }
  for (const r of rows) {
    const last = run[run.length - 1]
    const near = !last || r.startMs - last.endMs <= FLOW_MAX_GAP_MS
    if (r.seconds < FLOW_SHORT_SECONDS && near) run.push(r)
    else {
      flush()
      if (r.seconds < FLOW_SHORT_SECONDS) run.push(r)
      else out.push(r)
    }
  }
  flush()
  return out
}

export default function StudyResult() {
  const id = Number(useParams().sessionId)
  const user = useAuthStore((s) => s.user)
  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // 펼쳐 본 작업 흐름
  const [openFlows, setOpenFlows] = useState<number[]>([])
  const navigate = useNavigate()
  const [memo, setMemo] = useState<string | null>(null)
  const [memoState, setMemoState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const elapsed = useElapsed(session)

  const load = useCallback(async () => {
    const [s, a] = await Promise.all([getSession(id), listActivities(id)])
    setSession(s)
    setMemo((m) => m ?? s.memo ?? '')
    setActivities(a)
  }, [id])

  useEffect(() => {
    load().catch((e) => setError(errorMessage(e)))
  }, [load])

  // 소감은 적으면 잠시 뒤 자동으로 저장한다.
  useEffect(() => {
    if (memo === null || !session || memo.trim() === (session.memo ?? '')) return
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

  // 소감을 저장하고(바뀐 경우만) 기록 목록으로 간다.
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

  const breakSec = elapsed.breakSeconds
  const parts = [
    {
      key: 'study',
      label: '공부 추정',
      sec: breakdown.study,
      cls: styles.cStudy,
      color: DOT.STUDY_ESTIMATED,
    },
    {
      key: 'dist',
      label: '딴짓 후보',
      sec: breakdown.distraction,
      cls: styles.cDist,
      color: DOT.DISTRACTION_CANDIDATE,
    },
    { key: 'break', label: '휴식', sec: breakSec, cls: styles.cBreak, color: DOT.BREAK },
  ]
  const total = parts.reduce((acc, p) => acc + p.sec, 0)
  const ratio = total > 0 ? Math.round((breakdown.study / total) * 100) : 0
  const confirmed = activities.filter((a) => a.userClassification !== null).length
  const usageTotal = usage.reduce((acc, [, s]) => acc + s, 0)
  const usageMax = usage[0]?.[1] ?? 1
  const start = new Date(session.startedAt).getTime()
  const end = session.endedAt ? new Date(session.endedAt).getTime() : start

  return (
    <>
      <section className={styles.hero} aria-label="공부 결과">
        <div className={styles.savedTag}>
          <span aria-hidden="true">✓</span>
          기록은 자동으로 저장됐어요
        </div>
        <h1 className={styles.title}>수고했어요, {user?.nickname}님</h1>
        <p className={styles.lead}>
          {studyTypeLabel[session.studyType]} · {session.goal} · {formatHM(start)}부터{' '}
          {formatKoreanDuration(Math.max(0, (end - start) / 1000 - breakSec))}
        </p>
        <div className={styles.heroStats}>
          <div>
            <div className={styles.heroLabel}>기록한 시간</div>
            <div className={styles.heroValue}>
              {formatKoreanDuration(Math.max(0, (end - start) / 1000 - breakSec))}
            </div>
          </div>
          {activities.length > 0 && (
            <>
              <div>
                <div className={styles.heroLabel}>진짜 공부</div>
                <div className={`${styles.heroValue} ${styles.greenText}`}>
                  {formatKoreanDuration(breakdown.study)}
                </div>
              </div>
              <div>
                <div className={styles.heroLabel}>딴짓</div>
                <div className={styles.heroValue}>{session.distractionCount}번</div>
              </div>
            </>
          )}
        </div>
      </section>

      <section className={styles.memoCard} aria-label="한 줄 소감">
        <h2 className={styles.memoTitle}>
          한 줄 소감 <span className={styles.memoHint}>선택 · 적으면 자동으로 저장돼요</span>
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
          <section className={styles.section}>
            <div className={styles.head}>
              <h2 className={styles.h2}>공부 구성</h2>
              <span className={styles.meta}>
                총 {formatKoreanDuration(total)}
                {activities.length > 0 && ` · 공부 비율 ${ratio}%`}
              </span>
            </div>
            <ActivityTimeline
              activities={activities}
              startMs={start}
              endMs={end}
              emptyText="기록된 활동이 없어요."
            />
            <div className={styles.legend}>
              {parts.map((p) => (
                <span key={p.key} className={styles.legendItem}>
                  <span className={styles.sw} style={{ background: p.color }} />
                  {p.label} {formatKoreanDuration(p.sec)}
                </span>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.head}>
              <h2 className={styles.h2}>시간순 기록</h2>
              {confirmed > 0 && (
                <span
                  className={styles.meta}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <img src={circleCheck} alt="" width={12} />
                  직접 확인 {confirmed}건
                </span>
              )}
            </div>
            {activities.length === 0 ? (
              <p className={styles.empty}>기록된 활동이 없어요.</p>
            ) : (
              <div className={styles.list}>
                {groupFlows(mergeRows(activities)).map((r) =>
                  'flow' in r ? (
                    <div key={`f${r.key}`}>
                      <button
                        type="button"
                        className={`${styles.item} ${styles.flowRow}`}
                        aria-expanded={openFlows.includes(r.key)}
                        onClick={() =>
                          setOpenFlows((v) =>
                            v.includes(r.key) ? v.filter((k) => k !== r.key) : [...v, r.key],
                          )
                        }
                      >
                        <span className={styles.time}>
                          {formatHMS(r.startMs)}~{formatHMS(r.endMs)}
                        </span>
                        <span className={styles.dot} style={{ background: DOT[r.cls] }} />
                        <span className={styles.app}>
                          번갈아 사용 · {r.names.slice(0, 3).join(' · ')}
                          {r.names.length > 3 && ` 외 ${r.names.length - 3}개`}
                          <span className={styles.flowCount}>{r.rows.length}구간</span>
                        </span>
                        <span className={styles.dur}>
                          {formatPreciseDuration(r.seconds)}
                          <span className={styles.flowToggle}>
                            {openFlows.includes(r.key) ? '접기' : '펼치기'}
                          </span>
                        </span>
                      </button>
                      {openFlows.includes(r.key) &&
                        r.rows.map((c) => (
                          <div key={c.key} className={`${styles.item} ${styles.child}`}>
                            <span className={styles.time}>
                              {formatHMS(c.startMs)}~{formatHMS(c.endMs)}
                            </span>
                            <span className={styles.dot} style={{ background: DOT[c.cls] }} />
                            <span className={styles.app}>
                              {c.appName}
                              {c.confirmed && (
                                <img src={circleCheck} alt="직접 확인함" width={12} />
                              )}
                            </span>
                            <span className={styles.dur}>{formatPreciseDuration(c.seconds)}</span>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div key={r.key} className={styles.item}>
                      <span className={styles.time}>
                        {formatHMS(r.startMs)}~{formatHMS(r.endMs)}
                      </span>
                      <span className={styles.dot} style={{ background: DOT[r.cls] }} />
                      <span className={styles.app}>
                        {r.appName}
                        {r.confirmed && <img src={circleCheck} alt="직접 확인함" width={12} />}
                      </span>
                      <span className={styles.dur}>{formatPreciseDuration(r.seconds)}</span>
                    </div>
                  ),
                )}
              </div>
            )}
          </section>
        </>
      )}

      {activities.length > 0 && (
        <div className={styles.detail}>
          <section>
            <h2 className={styles.h2}>프로그램별 사용 시간</h2>
            {usage.length === 0 ? (
              <p className={styles.empty}>기록이 없어요.</p>
            ) : (
              <>
                <div className={styles.usage}>
                  {usage.slice(0, 6).map(([name, sec], i) => (
                    <div key={name} className={styles.usageRow}>
                      <span className={styles.usageName}>{name}</span>
                      <div className={styles.track}>
                        <div
                          className={`${styles.fill} ${i === 0 ? styles.fillTop : ''}`}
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
                  합계 {formatKoreanDuration(usageTotal)} · 휴식 {formatKoreanDuration(breakSec)}{' '}
                  제외
                </p>
              </>
            )}
          </section>
        </div>
      )}

      <div className={styles.save}>
        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}
        <button className={styles.saveBtn} disabled={busy} onClick={() => void saveAndLeave()}>
          <img src={check} alt="" width={11} />
          완료
        </button>
      </div>
    </>
  )
}
