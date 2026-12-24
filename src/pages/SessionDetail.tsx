import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import calendar from '../assets/icons/calendar-slate.svg'
import chevronLeft from '../assets/icons/chevron-left-slate.svg'
import trash from '../assets/icons/trash-slate.svg'
import { errorMessage } from '../api/client'
import {
  deleteSession,
  getActivities,
  getSession,
  listBreaks,
  updateActivity,
} from '../api/study'
import type {
  Activity,
  Classification,
  StudyBreak,
  StudySession,
} from '../types'
import {
  formatHMS,
  studyTypeLabel,
  withTime,
} from '../utils/format'
import ProgramsTable, { type ProgramRow } from './SessionDetail/ProgramsTable'
import SegmentEditor from './SessionDetail/SegmentEditor'
import SummaryCard from './SessionDetail/SummaryCard'
import TimelineTable from './SessionDetail/TimelineTable'
import { groupTimeline } from './SessionDetail/groupTimeline'
import { hm } from './SessionDetail/helpers'
import { LABEL, type Scope, type TimelineRow } from './SessionDetail/types'
import styles from './SessionDetail.module.css'

// 완료된 공부 세션 하나의 상세. 결과 요약, 시간순 기록 편집, 프로그램 통계
export default function SessionDetail() {
  const id = Number(useParams().sessionId)
  const navigate = useNavigate()
  const [session, setSession] = useState<StudySession | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [breaks, setBreaks] = useState<StudyBreak[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [openGroups, setOpenGroups] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [s, a, b] = await Promise.all([
      getSession(id),
      getActivities(id),
      listBreaks(id),
    ])
    setSession(s)
    setActivities(a)
    setBreaks(b.filter((x) => x.endedAt))
    setSelectedId((cur) =>
      cur && a.some((x) => x.id === cur) ? cur : (a[0]?.id ?? null),
    )
  }, [id])

  useEffect(() => {
    load().catch((e) => setError(errorMessage(e)))
  }, [load])

  const view = useMemo(() => {
    const by = (c: Classification) =>
      activities.filter((a) => a.effectiveClassification === c)
    const sum = (list: Activity[]) =>
      list.reduce((acc, a) => acc + a.durationSeconds, 0)
    const study = by('STUDY_ESTIMATED')
    const dist = by('DISTRACTION_CANDIDATE')
    const breakSec = session?.accumulatedBreakSeconds ?? 0
    const studySec = sum(study)
    const distSec = sum(dist)
    const total = studySec + distSec + breakSec
    const longest = study.reduce<Activity | null>(
      (best, a) =>
        !best || a.durationSeconds > best.durationSeconds ? a : best,
      null,
    )
    const firstDist = dist[0] ?? null

    // 같은 이름은 묶고, 분류는 시간이 가장 긴 쪽을 대표로 쓴다
    const groups = new Map<
      string,
      { count: number; sec: number; bySec: Map<Classification, number> }
    >()
    for (const a of activities) {
      const g = groups.get(a.appName) ?? {
        count: 0,
        sec: 0,
        bySec: new Map(),
      }
      g.count += 1
      g.sec += a.durationSeconds
      g.bySec.set(
        a.effectiveClassification,
        (g.bySec.get(a.effectiveClassification) ?? 0) + a.durationSeconds,
      )
      groups.set(a.appName, g)
    }
    const rows: ProgramRow[] = [...groups.entries()].map(([name, g]) => ({
      name,
      count: g.count,
      sec: g.sec,
      cls: LABEL[
        [...g.bySec.entries()].sort(
          (x, y) => y[1] - x[1],
        )[0][0] as Classification
      ],
    }))
    if (breakSec > 0)
      rows.push({
        name: '휴식',
        count: null,
        sec: breakSec,
        cls: LABEL.BREAK,
      })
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

  const timeline = useMemo<TimelineRow[]>(
    () =>
      [
        ...activities.map(
          (a): TimelineRow => ({ kind: 'activity', at: a.startedAt, a }),
        ),
        ...breaks.map(
          (b): TimelineRow => ({ kind: 'break', at: b.startedAt, b }),
        ),
      ].sort((x, y) => x.at.localeCompare(y.at)),
    [activities, breaks],
  )
  const grouped = useMemo(() => groupTimeline(timeline), [timeline])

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
      if (p.classification !== a.effectiveClassification)
        body.classification = p.classification
      if (p.start !== hm(a.startedAt))
        body.startedAt = withTime(a.startedAt, p.start)
      if (p.end !== hm(a.endedAt)) body.endedAt = withTime(a.endedAt, p.end)
      if (Object.keys(body).length > 0) await updateActivity(id, a.id, body)
      if (p.scope !== 'one' && body.classification) {
        const others = activities.filter(
          (x) =>
            x.appId === a.appId &&
            x.id !== a.id &&
            x.effectiveClassification !== p.classification,
        )
        for (const o of others)
          await updateActivity(id, o.id, {
            classification: p.classification,
          })
      }
      await load()
      setSaveMsg(
        Object.keys(body).length > 0 ? '저장했어요.' : '바뀐 내용이 없어요.',
      )
    } catch (e) {
      setSaveMsg(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (
      !session ||
      !window.confirm(
        `"${session.goal}" 기록과 활동 기록을 삭제할까요? 되돌릴 수 없어요.`,
      )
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

  return (
    <>
      <header className={styles.header}>
        <Link to="/history" className={styles.back}>
          <img src={chevronLeft} alt="" width={8} />
          기록 목록으로
        </Link>
        <div className={styles.headRight}>
          <button
            className={styles.delete}
            onClick={() => void remove()}
            disabled={!session}
          >
            <img src={trash} alt="" width={12} />
            기록 삭제
          </button>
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
          <div className={styles.kind}>
            {studyTypeLabel[session.studyType] ?? ''}
          </div>
          <h1 className={styles.title}>{session.goal}</h1>
          <div className={styles.when}>
            <img src={calendar} alt="" width={12} />
            {started.toLocaleDateString('ko-KR', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'short',
            })}
            <span aria-hidden="true">,</span>
            {formatHMS(started.getTime())}~
            {session.endedAt
              ? formatHMS(new Date(session.endedAt).getTime())
              : ''}
          </div>

          <SummaryCard
            studySec={view.studySec}
            distSec={view.distSec}
            breakSec={view.breakSec}
            total={view.total}
            longest={view.longest}
            firstDist={view.firstDist}
            distractionCount={session.distractionCount ?? 0}
          />

          <div className={styles.split}>
            <TimelineTable
              grouped={grouped}
              timelineCount={timeline.length}
              selectedId={selectedId}
              longestId={view.longest?.id ?? null}
              openGroups={openGroups}
              onSelect={(nid) => {
                setSelectedId(nid)
                setSaveMsg(null)
              }}
              onToggleGroup={(key) =>
                setOpenGroups((v) =>
                  v.includes(key) ? v.filter((k) => k !== key) : [...v, key],
                )
              }
            />
            {selected && (
              <SegmentEditor
                key={selected.id}
                activity={selected}
                sameAppCount={
                  activities.filter((x) => x.appId === selected.appId).length
                }
                busy={busy}
                message={saveMsg}
                onSave={(p) => void save(selected, p)}
              />
            )}
          </div>

          <ProgramsTable
            rows={view.rows}
            rowsTotal={view.rowsTotal}
            activitiesCount={activities.length}
          />
        </div>
      )}
    </>
  )
}
