import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import arrowDown from '../assets/icons/arrow-down-slate.svg'
import calendar from '../assets/icons/calendar-slate.svg'
import checkCircle from '../assets/icons/check-slate.svg'
import chevronLeft from '../assets/icons/chevron-left-slate.svg'
import chevronDown from '../assets/icons/chevron-down.svg'
import flag from '../assets/icons/flag-slate.svg'
import stopwatch from '../assets/icons/stopwatch-slate.svg'
import trash from '../assets/icons/trash-slate.svg'
import { errorMessage } from '../api/client'
import {
  deleteSession,
  getSession,
  listActivities,
  listBreaks,
  updateActivity,
} from '../api/study'
import AccountBar from '../components/AccountBar'
import Sidebar from '../components/Sidebar'
import type {
  Activity,
  Classification,
  StudyBreak,
  StudySession,
} from '../types'
import {
  formatHM,
  formatHMS,
  formatKoreanDuration,
  formatPreciseDuration,
  studyTypeLabel,
  withTime,
} from '../utils/format'
import styles from './SessionDetail.module.css'

const LABEL: Record<Classification, string> = {
  STUDY_ESTIMATED: '공부',
  DISTRACTION_CANDIDATE: '딴짓',
  BREAK: '휴식',
  UNKNOWN: '미분류', // 예전에 "확인 필요"로 기록된 구간(지금은 새로 생기지 않는다)
}
const CHOICES: Classification[] = ['STUDY_ESTIMATED', 'DISTRACTION_CANDIDATE', 'BREAK']
const DOT: Record<Classification, string> = {
  STUDY_ESTIMATED: styles.swStudy,
  DISTRACTION_CANDIDATE: styles.swDist,
  BREAK: styles.swBreak,
  UNKNOWN: styles.swUnknown,
}

const mins = (sec: number) => `${Math.round(sec / 60)}분`
const hm = (iso: string) => formatHM(new Date(iso).getTime()) // 시각 입력칸용(HH:MM)
type TimelineRow =
  | { kind: 'activity'; at: string; a: Activity }
  | { kind: 'break'; at: string; b: StudyBreak }
/** 짧은 활동이 연달아 번갈아 나온 묶음(표시만 접는다. 기록·분류는 그대로) */
interface FlowGroup {
  kind: 'group'
  key: string
  startedAt: string
  endedAt: string
  rows: Activity[]
  names: string[]
  seconds: number
  cls: Classification
}

const FLOW_SHORT_SECONDS = 60 // 이보다 짧은 구간만 번갈아 사용으로 본다
const FLOW_GAP_MS = 10_000 // 구간 사이 간격이 이 안이어야 이어진 것으로 본다
const FLOW_MIN_ROWS = 3

/** 60초 미만의 활동 3개 이상이 10초 이내 간격으로 이어지면 "번갈아 사용" 한 줄로 묶는다. 휴식은 묶음을 끊는다. */
function groupTimeline(rows: TimelineRow[]): (TimelineRow | FlowGroup)[] {
  const out: (TimelineRow | FlowGroup)[] = []
  let run: Activity[] = []
  const flush = () => {
    if (run.length >= FLOW_MIN_ROWS) {
      const secs: Partial<Record<Classification, number>> = {}
      for (const a of run) secs[a.effectiveClassification] = (secs[a.effectiveClassification] ?? 0) + a.durationSeconds
      const cls = (Object.entries(secs).sort((x, y) => y[1]! - x[1]!)[0][0]) as Classification
      const names: string[] = []
      for (const a of run) if (!names.includes(a.appName)) names.push(a.appName)
      out.push({
        kind: 'group',
        key: `g${run[0].id}`,
        startedAt: run[0].startedAt,
        endedAt: run[run.length - 1].endedAt,
        rows: run,
        names,
        seconds: run.reduce((s, a) => s + a.durationSeconds, 0),
        cls,
      })
    } else {
      for (const a of run) out.push({ kind: 'activity', at: a.startedAt, a })
    }
    run = []
  }
  for (const r of rows) {
    if (r.kind === 'break') {
      flush()
      out.push(r)
      continue
    }
    const a = r.a
    if (a.durationSeconds >= FLOW_SHORT_SECONDS) {
      flush()
      out.push(r)
      continue
    }
    const prev = run[run.length - 1]
    if (prev && new Date(a.startedAt).getTime() - new Date(prev.endedAt).getTime() > FLOW_GAP_MS) flush()
    run.push(a)
  }
  flush()
  return out
}

const hms = (iso: string) => formatHMS(new Date(iso).getTime()) // 화면 표시용(HH:MM:SS)
const range = (a: Activity) => `${hms(a.startedAt)}~${hms(a.endedAt)}`

type Scope = 'one' | 'app'

interface EditorProps {
  activity: Activity
  sameAppCount: number
  busy: boolean
  message: string | null
  onSave: (patch: {
    classification: Classification
    start: string
    end: string
    scope: Scope
  }) => void
}

/** key={activity.id}로 구간이 바뀔 때마다 입력 상태를 새로 시작한다. */
function SegmentEditor({ activity, sameAppCount, busy, message, onSave }: EditorProps) {
  const [classification, setClassification] = useState<Classification>(
    activity.effectiveClassification,
  )
  const [start, setStart] = useState(hm(activity.startedAt))
  const [end, setEnd] = useState(hm(activity.endedAt))
  const [scope, setScope] = useState<Scope>('one')
  const effectiveScope = scope

  return (
    <aside className={styles.editor} aria-label="선택한 구간 편집">
      <div className={styles.editorHead}>
        <div className={styles.editorKicker}>선택한 구간 편집</div>
        <div className={styles.editorTitle}>
          <span className={styles.editorApp}>{activity.appName}</span>
          <span className={styles.editorDur}>{mins(activity.durationSeconds)}</span>
        </div>
        <div className={styles.editorRange}>{range(activity)}</div>
      </div>
      <div className={styles.editorBody}>
        <div>
          <div className={styles.fieldTitle} id="cls-title">
            어떤 활동이었나요?
          </div>
          <div className={styles.choices} role="radiogroup" aria-labelledby="cls-title">
            {CHOICES.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={classification === c}
                className={`${styles.choice} ${classification === c ? styles.choiceOn : ''}`}
                onClick={() => setClassification(c)}
              >
                {LABEL[c]}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.times}>
          <label>
            <span className={styles.timeLabel}>시작 시간</span>
            <input
              className={styles.time}
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required
            />
          </label>
          <label>
            <span className={styles.timeLabel}>종료 시간</span>
            <input
              className={styles.time}
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              required
            />
          </label>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className={styles.fieldTitle} style={{ marginBottom: 4 }}>
            분류 적용 범위
          </legend>
          <div className={styles.radios}>
            <label className={styles.radio}>
              <input
                type="radio"
                name="scope"
                checked={effectiveScope === 'one'}
                onChange={() => setScope('one')}
              />
              이 구간만
            </label>
            <label className={styles.radio}>
              <input
                type="radio"
                name="scope"
                checked={effectiveScope === 'app'}
                onChange={() => setScope('app')}
                disabled={sameAppCount < 2}
              />
              이번 공부의 모든 {activity.appName} 구간
              {sameAppCount > 1 ? ` (${sameAppCount}개)` : ''}
            </label>
          </div>
        </fieldset>
        <div className={styles.saveBox}>
          {message && (
            <p className={styles.msg} role="alert">
              {message}
            </p>
          )}
          <button
            className={styles.saveBtn}
            disabled={busy || !start || !end}
            onClick={() =>
              onSave({ classification, start, end, scope: effectiveScope })
            }
          >
            {busy ? '저장 중…' : '구간 변경사항 저장'}
          </button>
        </div>
      </div>
    </aside>
  )
}

export default function SessionDetail() {
  const id = Number(useParams().sessionId)
  const navigate = useNavigate()
  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [breaks, setBreaks] = useState<StudyBreak[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const [s, a, b] = await Promise.all([getSession(id), listActivities(id), listBreaks(id)])
    setSession(s)
    setActivities(a)
    setBreaks(b.filter((x) => x.endedAt))
    setSelectedId((cur) =>
      cur && a.some((x) => x.id === cur)
        ? cur
        : (a[0]?.id ?? null),
    )
  }, [id])

  useEffect(() => {
    load().catch((e) => setError(errorMessage(e)))
  }, [load])

  const view = useMemo(() => {
    const by = (c: Classification) => activities.filter((a) => a.effectiveClassification === c)
    const sum = (list: Activity[]) => list.reduce((acc, a) => acc + a.durationSeconds, 0)
    const study = by('STUDY_ESTIMATED')
    const dist = by('DISTRACTION_CANDIDATE')
    const breakSec = session?.accumulatedBreakSeconds ?? 0
    const studySec = sum(study)
    const distSec = sum(dist)
    const total = studySec + distSec + breakSec
    const longest = study.reduce<Activity | null>(
      (best, a) => (!best || a.durationSeconds > best.durationSeconds ? a : best),
      null,
    )
    const firstDist = dist[0] ?? null
    // 프로그램별: 같은 이름은 묶고, 분류는 시간이 가장 긴 쪽을 대표로 쓴다.
    const groups = new Map<
      string,
      { count: number; sec: number; bySec: Map<Classification, number> }
    >()
    for (const a of activities) {
      const g = groups.get(a.appName) ?? { count: 0, sec: 0, bySec: new Map() }
      g.count += 1
      g.sec += a.durationSeconds
      g.bySec.set(
        a.effectiveClassification,
        (g.bySec.get(a.effectiveClassification) ?? 0) + a.durationSeconds,
      )
      groups.set(a.appName, g)
    }
    const rows = [...groups.entries()].map(([name, g]) => ({
      name,
      count: g.count as number | null,
      sec: g.sec,
      cls: LABEL[[...g.bySec.entries()].sort((x, y) => y[1] - x[1])[0][0]],
    }))
    if (breakSec > 0) rows.push({ name: '휴식', count: null, sec: breakSec, cls: LABEL.BREAK })
    rows.sort((x, y) => y.sec - x.sec)
    const rowsTotal = rows.reduce((acc, r) => acc + r.sec, 0)
    return {
      studySec,
      distSec,
      breakSec,
      total,
      longest,
      firstDist,
      rows,
      rowsTotal,
    }
  }, [activities, session])

  // 시간순 기록: 활동 구간과 휴식 구간을 시작 시각 순으로 합친다.
  const timeline = useMemo(
    () =>
      [
        ...activities.map((a) => ({ kind: 'activity' as const, at: a.startedAt, a })),
        ...breaks.map((b) => ({ kind: 'break' as const, at: b.startedAt, b })),
      ].sort((x, y) => x.at.localeCompare(y.at)),
    [activities, breaks],
  )

  const grouped = useMemo(() => groupTimeline(timeline), [timeline])
  const [openGroups, setOpenGroups] = useState<string[]>([])

  const selected = activities.find((a) => a.id === selectedId) ?? null

  async function save(
    a: Activity,
    p: {
      classification: Classification
      start: string
      end: string
      scope: Scope
    },
  ) {
    setBusy(true)
    setSaveMsg(null)
    try {
      const body: Parameters<typeof updateActivity>[2] = {}
      if (p.classification !== a.effectiveClassification) body.classification = p.classification
      if (p.start !== hm(a.startedAt)) body.startedAt = withTime(a.startedAt, p.start)
      if (p.end !== hm(a.endedAt)) body.endedAt = withTime(a.endedAt, p.end)
      if (Object.keys(body).length > 0) await updateActivity(id, a.id, body)
      if (p.scope !== 'one' && body.classification) {
        const others = activities.filter(
          (x) =>
            x.appId === a.appId && x.id !== a.id && x.effectiveClassification !== p.classification,
        )
        for (const o of others) await updateActivity(id, o.id, { classification: p.classification })
      }
      await load()
      setSaveMsg(Object.keys(body).length > 0 ? '저장했어요.' : '바뀐 내용이 없어요.')
    } catch (e) {
      setSaveMsg(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (
      !session ||
      !window.confirm(`"${session.goal}" 기록과 활동 기록을 삭제할까요? 되돌릴 수 없어요.`)
    )
      return
    try {
      await deleteSession(id)
      navigate('/history', { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  if (!Number.isFinite(id)) return <Navigate to="/history" replace />
  if (session && session.status !== 'COMPLETED')
    return <Navigate to={`/study/session/${id}`} replace />

  const started = session ? new Date(session.startedAt) : null
  const pct = view.total > 0 ? Math.round((view.studySec / view.total) * 100) : 0

  return (
    <div className={styles.shell}>
      <Sidebar />
      <div className={styles.main}>
        <header className={styles.header}>
          <Link to="/history" className={styles.back}>
            <img src={chevronLeft} alt="" width={8} />
            기록 목록으로
          </Link>
          <div className={styles.headRight}>
            <button className={styles.delete} onClick={() => void remove()} disabled={!session}>
              <img src={trash} alt="" width={12} />
              기록 삭제
            </button>
            <AccountBar />
          </div>
        </header>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {!session && !error && <p style={{ padding: 40 }}>불러오는 중…</p>}

        {session && started && (
          <div className={styles.content}>
            <div className={styles.kind}>{studyTypeLabel[session.studyType]}</div>
            <h1 className={styles.title}>{session.goal}</h1>
            <div className={styles.when}>
              <img src={calendar} alt="" width={12} />
              {started.toLocaleDateString('ko-KR', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                weekday: 'short',
              })}
              <span aria-hidden="true">·</span>
              {hms(session.startedAt)}~{session.endedAt ? hms(session.endedAt) : ''}
            </div>

            <section className={styles.card} aria-label="이번 공부 결과">
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>이번 공부 결과</h2>
                <span className={styles.totalNote}>
                  전체 시간 <b>{formatKoreanDuration(view.total)}</b>
                </span>
              </div>
              <div className={styles.stats}>
                <div className={styles.stat}>
                  <div className={`${styles.statLabel} ${styles.statLabelStrong}`}>
                    <span className={`${styles.sw} ${styles.swStudy}`} />
                    실제 공부
                  </div>
                  <div className={styles.statRow}>
                    <span className={styles.statBig}>{formatKoreanDuration(view.studySec)}</span>
                    {view.total > 0 && <span className={styles.statSub}>전체의 약 {pct}%</span>}
                  </div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statLabel}>
                    <span className={`${styles.sw} ${styles.swDist}`} />
                    딴짓
                  </div>
                  <div className={styles.statRow}>
                    <span className={styles.statMid}>{formatKoreanDuration(view.distSec)}</span>
                    <span className={styles.statSub}>{session.distractionCount}번</span>
                  </div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statLabel}>
                    <span className={`${styles.sw} ${styles.swBreak}`} />
                    휴식
                  </div>
                  <div className={styles.statRow}>
                    <span className={styles.statMid}>{formatKoreanDuration(view.breakSec)}</span>
                  </div>
                </div>
              </div>
              <div className={styles.bar} role="img" aria-label="공부·딴짓·휴식 비율">
                <div
                  className={styles.barSeg}
                  style={{ flex: view.studySec, background: 'var(--slate-950)' }}
                />
                <div
                  className={styles.barSeg}
                  style={{ flex: view.distSec, background: 'var(--slate-600)' }}
                />
                <div
                  className={styles.barSeg}
                  style={{ flex: view.breakSec, background: 'var(--slate-400)' }}
                />
              </div>
              <div className={styles.moments}>
                <span className={styles.moment}>
                  <img src={stopwatch} alt="" width={12} />
                  가장 길게 집중
                  {view.longest ? (
                    <>
                      <b>{mins(view.longest.durationSeconds)}</b>({range(view.longest)})
                    </>
                  ) : (
                    <b>—</b>
                  )}
                </span>
                <span className={styles.moment}>
                  <img src={flag} alt="" width={12} />첫 딴짓
                  {view.firstDist ? (
                    <>
                      <b>{hms(view.firstDist.startedAt)}</b>({view.firstDist.appName})
                    </>
                  ) : (
                    <b>—</b>
                  )}
                </span>
              </div>
            </section>

            <div className={styles.split}>
              <section ref={listRef} aria-label="시간순 기록">
                <div className={styles.listHead}>
                  <h2 className={styles.h2}>
                    시간순 기록<small>{timeline.length}개 구간</small>
                  </h2>
                  <span className={styles.legend}>
                    <img src={checkCircle} alt="" width={12} />
                    직접 확인함
                  </span>
                </div>
                {timeline.length === 0 ? (
                  <p className={styles.empty}>기록된 활동이 없어요.</p>
                ) : (
                  <div className={styles.table}>
                    <div className={styles.thead}>
                      <span>시간대</span>
                      <span>활동</span>
                      <span>분류</span>
                      <span>시간</span>
                      <span />
                    </div>
                    {grouped.map((row) => {
                      if (row.kind === 'break')
                        return (
                          <div
                            key={`b${row.b.startedAt}`}
                            className={`${styles.trow} ${styles.breakRow}`}
                          >
                            <span className={styles.range}>
                              {hms(row.b.startedAt)}~{hms(row.b.endedAt!)}
                            </span>
                            <span className={styles.app}>휴식</span>
                            <span className={styles.cls}>
                              <span className={`${styles.dot} ${DOT.BREAK}`} />
                              {LABEL.BREAK}
                            </span>
                            <span className={styles.dur}>
                              {formatPreciseDuration(
                                (new Date(row.b.endedAt!).getTime() -
                                  new Date(row.b.startedAt).getTime()) /
                                  1000,
                              )}
                            </span>
                            <span />
                          </div>
                        )
                      const activityRow = (a: Activity, child = false) => (
                        <button
                          key={a.id}
                          className={`${styles.trow} ${a.id === selectedId ? styles.trowOn : ''} ${child ? styles.childRow : ''}`}
                          aria-pressed={a.id === selectedId}
                          onClick={() => {
                            setSelectedId(a.id)
                            setSaveMsg(null)
                          }}
                        >
                          <span className={styles.range}>{range(a)}</span>
                          <span className={styles.app}>
                            {a.appName}
                            {view.longest?.id === a.id && (
                              <span className={styles.tag}>최장 집중</span>
                            )}
                          </span>
                          <span
                            className={`${styles.cls} ${a.effectiveClassification === 'UNKNOWN' ? styles.clsOn : ''}`}
                          >
                            <span className={`${styles.dot} ${DOT[a.effectiveClassification]}`} />
                            {LABEL[a.effectiveClassification]}
                            {a.userClassification && (
                              <img src={checkCircle} alt="직접 확인함" width={12} />
                            )}
                          </span>
                          <span className={styles.dur}>{formatPreciseDuration(a.durationSeconds)}</span>
                        </button>
                      )
                      if (row.kind === 'activity') return activityRow(row.a)
                      // 번갈아 사용: 줄 오른쪽 아래 화살표로 펼치고 접는다(개별 줄에는 화살표를 두지 않는다)
                      const open = openGroups.includes(row.key)
                      return (
                        <div key={row.key}>
                          <button
                            className={`${styles.trow} ${styles.groupRow} ${open ? styles.groupRowOpen : ''}`}
                            aria-expanded={open}
                            onClick={() =>
                              setOpenGroups((v) =>
                                v.includes(row.key) ? v.filter((k) => k !== row.key) : [...v, row.key],
                              )
                            }
                          >
                            <span className={styles.range}>
                              {hms(row.startedAt)}~{hms(row.endedAt)}
                            </span>
                            <span className={styles.app}>
                              {/* 이름은 2개까지만 보여 한 줄에 들어가게 하고 나머지는 "외 N개". 구간 수는 태그로 보여 준다 */}
                              <span className={styles.appName}>
                                번갈아 사용 · {row.names.slice(0, 2).join(' · ')}
                                {row.names.length > 2 && `\u00A0외\u00A0${row.names.length - 2}개`}
                              </span>
                              <span className={styles.tag}>
                                {row.rows.length}구간
                              </span>
                            </span>
                            <span className={styles.cls}>
                              <span className={`${styles.dot} ${DOT[row.cls]}`} />
                              {LABEL[row.cls]}
                            </span>
                            <span className={styles.dur}>{formatPreciseDuration(row.seconds)}</span>
                            <img
                              className={`${styles.go} ${open ? styles.goOpen : ''}`}
                              src={chevronDown}
                              alt={open ? '접기' : '펼치기'}
                              width={12}
                            />
                          </button>
                          {open && (
                            <div className={styles.groupBody}>
                              {row.rows.map((a) => activityRow(a, true))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              {selected && (
                <SegmentEditor
                  key={selected.id}
                  activity={selected}
                  sameAppCount={activities.filter((x) => x.appId === selected.appId).length}
                  busy={busy}
                  message={saveMsg}
                  onSave={(p) => void save(selected, p)}
                />
              )}
            </div>

            <section className={styles.programs} aria-label="프로그램과 휴식에 쓴 시간">
              <div className={styles.pHead}>
                <h2 className={styles.h2}>프로그램과 휴식에 쓴 시간</h2>
                <span className={styles.pNote}>이번 공부 전체 기준</span>
              </div>
              {view.rows.length === 0 ? (
                <p className={styles.empty}>기록이 없어요.</p>
              ) : (
                <div className={styles.ptable}>
                  <div className={`${styles.prow} ${styles.prowHead}`}>
                    <span>활동</span>
                    <span>분류</span>
                    <span className={styles.right}>횟수</span>
                    <span className={styles.right}>비중</span>
                    <span className={styles.right}>
                      시간
                      <img
                        className={styles.sortIcon}
                        src={arrowDown}
                        alt="시간 내림차순"
                        width={9}
                      />
                    </span>
                  </div>
                  {view.rows.map((r) => (
                    <div key={r.name} className={styles.prow}>
                      <span className={styles.pname}>{r.name}</span>
                      <span className={styles.pcls}>{r.cls}</span>
                      <span className={styles.pnum}>{r.count === null ? '—' : `${r.count}번`}</span>
                      <span className={styles.pnum}>
                        {view.rowsTotal > 0 ? ((r.sec / view.rowsTotal) * 100).toFixed(1) : '0.0'}%
                      </span>
                      <span className={styles.ptime}>{mins(r.sec)}</span>
                    </div>
                  ))}
                  <div className={`${styles.prow} ${styles.prowTotal}`}>
                    <span>합계</span>
                    <span />
                    <span
                      className={styles.pnum}
                      style={{ color: 'var(--slate-950)', fontWeight: 600 }}
                    >
                      {activities.length}번
                    </span>
                    <span
                      className={styles.pnum}
                      style={{ color: 'var(--slate-950)', fontWeight: 600 }}
                    >
                      100%
                    </span>
                    <span className={styles.ptime}>{formatKoreanDuration(view.rowsTotal)}</span>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
