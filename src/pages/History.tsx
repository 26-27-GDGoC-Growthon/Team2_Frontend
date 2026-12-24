import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import penToSquare from '../assets/icons/pen-to-square.svg'
import playWhite from '../assets/icons/play-white.svg'
import trashCan from '../assets/icons/trash-can.svg'
import { errorMessage } from '../api/client'
import { deleteSession, listSessions } from '../api/study'
import SessionEditDialog from '../components/SessionEditDialog'
import ui from '../components/ui.module.css'
import type { StudySession, StudyType } from '../types'
import { formatHM, formatKoreanDuration, studySecondsOf, studyTypeLabel } from '../utils/format'
import styles from './History.module.css'

type Filter = 'ALL' | StudyType
const TYPES = Object.keys(studyTypeLabel) as StudyType[]
const DAY = 24 * 60 * 60 * 1000
const DOW = ['일', '월', '화', '수', '목', '금', '토']
const RECENT_DAYS = 7

const startOfDay = (ms: number) => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
const dayKey = (ms: number) => startOfDay(ms)
const dayLabel = (ms: number) => {
  const d = new Date(ms)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`
}

export default function History() {
const [now] = useState(() => Date.now())
  const today = startOfDay(now)
  const [sessions, setSessions] = useState<StudySession[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('ALL')
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [editing, setEditing] = useState<StudySession | null>(null)
  const [windowDays, setWindowDays] = useState(RECENT_DAYS)
  const [selected, setSelected] = useState<number | null>(null)
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })

  useEffect(() => {
    listSessions()
      .then(setSessions)
      .catch((e) => setError(errorMessage(e)))
  }, [])

  const filtered = useMemo(
    () => (sessions ?? []).filter((s) => filter === 'ALL' || s.studyType === filter),
    [sessions, filter],
  )

  // 보고 있는 구간: 목록은 최근 N일, 달력은 고른 달
  const rangeItems = useMemo(() => {
    if (view === 'calendar') {
      return filtered.filter((s) => {
        const d = new Date(s.startedAt)
        return d.getFullYear() === cursor.y && d.getMonth() === cursor.m
      })
    }
    const from = today - (windowDays - 1) * DAY
    return filtered.filter((s) => new Date(s.startedAt).getTime() >= from)
  }, [filtered, view, cursor, windowDays, today])

  const totals = useMemo(
    () => ({
      study: rangeItems.reduce((acc, s) => acc + studySecondsOf(s, now), 0),
      count: rangeItems.length,
      dist: rangeItems.reduce((acc, s) => acc + s.distractionCount, 0),
    }),
    [rangeItems, now],
  )

  const groups = useMemo(() => {
    const m = new Map<number, StudySession[]>()
    for (const s of [...rangeItems].sort((a, b) => b.startedAt.localeCompare(a.startedAt))) {
      const k = dayKey(new Date(s.startedAt).getTime())
      m.set(k, [...(m.get(k) ?? []), s])
    }
    return [...m.entries()].sort((a, b) => b[0] - a[0])
  }, [rangeItems])

  function moveMonth(delta: number) {
    setSelected(null)
    setCursor(({ y, m }) => {
      const d = new Date(y, m + delta, 1)
      return { y: d.getFullYear(), m: d.getMonth() }
    })
  }

  async function remove(s: StudySession) {
    if (!window.confirm(`"${s.goal}" 기록과 활동 기록을 삭제할까요? 되돌릴 수 없어요.`)) return
    try {
      await deleteSession(s.id)
      setSessions((cur) => cur?.filter((x) => x.id !== s.id) ?? null)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  if (!sessions) return error ? <p className={ui.error}>{error}</p> : <p>불러오는 중…</p>

  const from = today - (windowDays - 1) * DAY
  const fromD = new Date(from)
  const subtitle =
    view === 'calendar'
      ? `${cursor.m + 1}월 한 달`
      : windowDays === RECENT_DAYS
        ? `최근 7일, ${fromD.getMonth() + 1}월 ${fromD.getDate()}일~${new Date(today).getDate()}일`
        : `최근 ${windowDays}일`
  const hasOlder = filtered.some((s) => new Date(s.startedAt).getTime() < from)

  const renderRow = (s: StudySession) => {
    const started = new Date(s.startedAt)
    const running = s.status !== 'COMPLETED'
    return (
      <div key={s.id} className={styles.row}>
        <span className={styles.time}>{formatHM(started.getTime())}</span>
        <Link to={running ? `/study/session/${s.id}` : `/history/${s.id}`} className={styles.main}>
          <span className={styles.goal}>{s.goal}</span>
          <span className={styles.sub}>
            {studyTypeLabel[s.studyType]}, {formatHM(started.getTime())}~
            {s.endedAt ? formatHM(new Date(s.endedAt).getTime()) : '진행 중'}, 딴짓{' '}
            {s.distractionCount}번
          </span>
        </Link>
        <span className={styles.dur}>
          {running ? '진행 중' : formatKoreanDuration(studySecondsOf(s, now))}
        </span>
        <span className={styles.actions}>
          <button className={styles.icon} onClick={() => setEditing(s)} aria-label="기록 수정">
            <img src={penToSquare} alt="" width={15} />
          </button>
          <button
            className={styles.icon}
            onClick={() => void remove(s)}
            aria-label="기록 삭제"
            disabled={running}
            title={running ? '진행 중인 공부는 삭제할 수 없어요' : undefined}
          >
            <img src={trashCan} alt="" width={13} />
          </button>
        </span>
      </div>
    )
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>공부 기록</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        <div className={styles.tools}>
          <div className={styles.seg} role="group" aria-label="보기 방식">
            <button
              className={`${styles.segBtn} ${view === 'list' ? styles.segOn : ''}`}
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
            >
              목록
            </button>
            <button
              className={`${styles.segBtn} ${view === 'calendar' ? styles.segOn : ''}`}
              aria-pressed={view === 'calendar'}
              onClick={() => setView('calendar')}
            >
              달력
            </button>
          </div>
          <Link to="/study/setup" className={styles.start}>
            <img src={playWhite} alt="" width={11} />
            공부 시작
          </Link>
        </div>
      </div>
      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}

      <section className={styles.cards} aria-label="요약">
        <div className={styles.card}>
          <div className={styles.cardLabel}>진짜 공부</div>
          <div className={`${styles.cardValue} ${styles.green}`}>
            {formatKoreanDuration(totals.study)}
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>공부 횟수</div>
          <div className={styles.cardValue}>{totals.count}번</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>딴짓</div>
          <div className={styles.cardValue}>{totals.dist}번</div>
        </div>
      </section>

      {view === 'list' ? (
        <>
          <div className={styles.chips} role="group" aria-label="공부 유형 필터">
            {(['ALL', ...TYPES] as Filter[]).map((t) => (
              <button
                key={t}
                className={`${styles.chip} ${filter === t ? styles.chipOn : ''}`}
                aria-pressed={filter === t}
                onClick={() => setFilter(t)}
              >
                {t === 'ALL' ? '전체' : studyTypeLabel[t]}
              </button>
            ))}
          </div>
          {groups.length === 0 ? (
            <div className={styles.empty}>
              <div className={styles.emptyTitle}>이 기간에는 공부 기록이 없어요</div>
              <div className={styles.emptySub}>공부를 마치면 날짜별로 이곳에 쌓여요.</div>
            </div>
          ) : (
            groups.map(([k, items]) => (
              <section key={k} className={styles.group}>
                <h2 className={styles.groupTitle}>{dayLabel(k)}</h2>
                {items.map(renderRow)}
              </section>
            ))
          )}
          {hasOlder && (
            <button className={styles.more} onClick={() => setWindowDays((d) => d + 30)}>
              이전 기록 더 보기
            </button>
          )}
        </>
      ) : (
        <Calendar
          y={cursor.y}
          m={cursor.m}
          items={rangeItems}
          now={now}
          todayMs={today}
          selected={selected}
          onSelect={setSelected}
          onMove={moveMonth}
          renderRow={renderRow}
        />
      )}

      {editing && (
        <SessionEditDialog
          session={editing}
          onClose={() => setEditing(null)}
          onSaved={(u) =>
            setSessions(
              (cur) =>
                cur?.map((x) =>
                  x.id === u.id ? { ...x, goal: u.goal, studyType: u.studyType } : x,
                ) ?? null,
            )
          }
        />
      )}
    </div>
  )
}

// 달력 보기: 날짜 칸에 그날의 공부 시간을 보여 주고(많을수록 진하게), 누르면 아래에 그날의 기록이 나온다
function Calendar({
  y,
  m,
  items,
  now,
  todayMs,
  selected,
  onSelect,
  onMove,
  renderRow,
}: {
  y: number
  m: number
  items: StudySession[]
  now: number
  todayMs: number
  selected: number | null
  onSelect: (day: number | null) => void
  onMove: (delta: number) => void
  renderRow: (s: StudySession) => React.ReactNode
}) {
  const first = new Date(y, m, 1).getDay()
  const days = new Date(y, m + 1, 0).getDate()
  const byDay = new Map<number, StudySession[]>()
  for (const s of [...items].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const d = new Date(s.startedAt).getDate()
    byDay.set(d, [...(byDay.get(d) ?? []), s])
  }
  const secs = (list: StudySession[]) => list.reduce((acc, s) => acc + studySecondsOf(s, now), 0)
  const max = Math.max(1, ...[...byDay.values()].map(secs))
  const shade = (sec: number) => {
    if (sec <= 0) return undefined
    const t = Math.min(1, sec / max)
    return `rgba(47, 125, 80, ${0.16 + 0.44 * t})`
  }
  const isNow = (day: number) => new Date(y, m, day).getTime() === todayMs
  const selList = selected ? (byDay.get(selected) ?? []) : []

  return (
    <>
      <section className={styles.calCard} aria-label={`${y}년 ${m + 1}월 공부 달력`}>
        <div className={styles.calHead}>
          <h2 className={styles.calTitle}>
            {y}년 {m + 1}월
          </h2>
          <div className={styles.calNav}>
            <button className={styles.arrow} onClick={() => onMove(-1)} aria-label="이전 달">
              ‹
            </button>
            <button className={styles.arrow} onClick={() => onMove(1)} aria-label="다음 달">
              ›
            </button>
          </div>
        </div>
        <div className={styles.calGrid} role="grid">
          {DOW.map((d) => (
            <span key={d} className={styles.dow} role="columnheader">
              {d}
            </span>
          ))}
          {Array.from({ length: first }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day = i + 1
            const list = byDay.get(day) ?? []
            const sec = secs(list)
            const future = new Date(y, m, day).getTime() > todayMs
            return (
              <button
                key={day}
                type="button"
                role="gridcell"
                className={`${styles.day} ${isNow(day) ? styles.dayToday : ''} ${selected === day ? styles.daySel : ''} ${future ? styles.dayFuture : ''}`}
                style={{ background: shade(sec) }}
                disabled={list.length === 0}
                onClick={() => onSelect(selected === day ? null : day)}
              >
                <span className={styles.dayNum}>{day}</span>
                {sec > 0 && <span className={styles.dayTime}>{formatKoreanDuration(sec)}</span>}
              </button>
            )
          })}
        </div>
      </section>
      {selected && selList.length > 0 && (
        <section className={styles.group}>
          <h2 className={styles.groupTitle}>{dayLabel(new Date(y, m, selected).getTime())}</h2>
          {selList.map(renderRow)}
        </section>
      )}
    </>
  )
}
