import { useEffect, useRef, useState } from 'react'
import type { Activity, Classification } from '../types'
import { displayName, formatHMS, formatKoreanDuration } from '../utils/format'
import styles from './ActivityTimeline.module.css'

// 1분당 최소 너비(px). 공부가 길어지면 이 너비를 지켜 가로로 스크롤한다
const PX_PER_MIN = 14
// 막대 폭이 이보다 좁으면 이름 라벨을 생략한다(마우스 오버 툴팁)
const LABEL_MIN_PX = 48
// 기록이 촘촘할 때 최소 너비와 1분당 최대 너비
const MIN_BLOCK_PX = 56
const MAX_PX_PER_MIN = 120

const segClass: Partial<Record<Classification, string>> = {
  DISTRACTION_CANDIDATE: styles.segDist,
  UNKNOWN: styles.segCheck,
  BREAK: styles.segBreak,
}

// 1분 미만은 초 단위로. 막대마다 "0분"만 보이지 않게
const shortDuration = (sec: number) =>
  sec < 60 ? `${Math.max(1, Math.round(sec))}초` : formatKoreanDuration(sec)

interface Props {
  activities: Activity[]
  startMs: number
  endMs: number
  // 진행 중 공부는 가장 오른쪽("지금")을 보여 주고 새 기록이 오면 따라간다
  live?: boolean
  emptyText?: string
}

// 프로그램 사용 타임라인(공부 진행/결과 공용). 15초 단위 이어진 같은 프로그램은 하나의 막대로 합치고,
// 1분당 최소 너비를 지켜 길면 가로로 스크롤. 눈금은 서로 64px 이상 떨어지게 자동 선택
export default function ActivityTimeline({
  activities,
  startMs: t0,
  endMs,
  live = false,
  emptyText = 'Helper가 연결되면 프로그램 사용 기록이 여기에 표시돼요.',
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickRight = useRef(live)
  const [viewW, setViewW] = useState(0)

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = () => setViewW(el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const activityCount = activities.length
  useEffect(() => {
    const el = scrollRef.current
    if (live && el && stickRight.current) el.scrollLeft = el.scrollWidth
  }, [live, endMs, activityCount, viewW])

  const t1 = Math.max(endMs, t0 + 60_000)
  const span = t1 - t0
  const pct = (ms: number) =>
    Math.min(100, Math.max(0, ((ms - t0) / span) * 100))
  const spanMin = Math.max(1, span / 60_000)

  // 15초 단위 이어진 같은 프로그램은 하나의 막대로 합친다
  const merged: {
    key: number
    appName: string
    cls: Classification
    startMs: number
    endMs: number
    seconds: number
  }[] = []
  const ordered = [...activities].sort(
    (x, y) => new Date(x.startedAt).getTime() - new Date(y.startedAt).getTime(),
  )
  for (const a of ordered) {
    const startMs = new Date(a.startedAt).getTime()
    const end = new Date(a.endedAt).getTime()
    const last = merged[merged.length - 1]
    if (
      last &&
      last.appName === displayName(a) &&
      last.cls === a.effectiveClassification &&
      startMs - last.endMs <= 5000
    ) {
      last.endMs = Math.max(last.endMs, end)
      last.seconds += a.durationSeconds
    } else {
      merged.push({
        key: a.id,
        appName: displayName(a),
        cls: a.effectiveClassification,
        startMs,
        endMs: end,
        seconds: a.durationSeconds,
      })
    }
  }
  const shortest = merged.reduce(
    (m, b) =>
      (b.endMs - b.startMs) / 1000 >= 20
        ? Math.min(m, (b.endMs - b.startMs) / 60_000)
        : m,
    Infinity,
  )
  const pxPerMinWanted = Number.isFinite(shortest)
    ? Math.min(MAX_PX_PER_MIN, Math.max(PX_PER_MIN, MIN_BLOCK_PX / shortest))
    : PX_PER_MIN
  const innerPx = Math.max(viewW, Math.ceil(spanMin * pxPerMinWanted))
  const scrolls = viewW > 0 && innerPx > viewW
  const showLabel = (widthPct: number) =>
    (widthPct / 100) * innerPx >= LABEL_MIN_PX
  const blocks = merged.map((m) => ({
    ...m,
    left: pct(m.startMs),
    width: Math.max(0.4, pct(m.endMs) - pct(m.startMs)),
  }))
  // 너무 짧아 이름이 안 들어가는 구간은 위/아래 여백에 선으로 이어 주석처럼 표시
  const ANNO_ROW = 22
  const ANNO_MAX_ROWS = 3
  const textWidth = (t: string) =>
    [...t].reduce((w, ch) => w + (ch.charCodeAt(0) > 255 ? 12.5 : 7.2), 12)
  const annoEnds = { top: [] as number[], bottom: [] as number[] }
  let annoSide: 'top' | 'bottom' = 'top'
  const annos: {
    key: number
    text: string
    cx: number
    x: number
    side: 'top' | 'bottom'
    row: number
  }[] = []
  for (const b of blocks) {
    if (showLabel(b.width)) continue
    const text = `${b.appName} ${shortDuration(b.seconds)}`
    const w = textWidth(text)
    const cx = ((b.left + b.width / 2) / 100) * innerPx
    const x = Math.min(Math.max(0, cx - w / 2), Math.max(0, innerPx - w))
    const order: ('top' | 'bottom')[] =
      annoSide === 'top' ? ['top', 'bottom'] : ['bottom', 'top']
    for (const side of order) {
      const row = annoEnds[side].findIndex((end) => x >= end + 6)
      const slot =
        row >= 0
          ? row
          : annoEnds[side].length < ANNO_MAX_ROWS
            ? annoEnds[side].length
            : -1
      if (slot < 0) continue
      annoEnds[side][slot] = x + w
      annos.push({ key: b.key, text, cx, x, side, row: slot })
      annoSide = side === 'top' ? 'bottom' : 'top'
      break
    }
  }
  const topRows = annoEnds.top.length
  const bottomRows = annoEnds.bottom.length

  const pxPerMin = innerPx / spanMin
  const stepMs =
    ([1, 2, 5, 10, 15, 30, 60].find((m) => m * pxPerMin >= 64) ?? 60) * 60_000
  const ticks: number[] = []
  for (let t = Math.ceil(t0 / stepMs) * stepMs; t < t1; t += stepMs) {
    const x = (pct(t) / 100) * innerPx
    if (x > 48 && x < innerPx - 96) ticks.push(t)
  }

  return (
    <div className={styles.timeline}>
      <div
        className={styles.scroller}
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget
          stickRight.current =
            el.scrollWidth - el.clientWidth - el.scrollLeft < 40
        }}
      >
        <div className={styles.inner} style={{ width: innerPx || undefined }}>
          {topRows > 0 && (
            <div
              className={styles.annoTop}
              style={{ height: topRows * ANNO_ROW + 6 }}
            >
              {annos
                .filter((a) => a.side === 'top')
                .map((a) => (
                  <span key={`t${a.key}`}>
                    <i
                      className={styles.annoLine}
                      style={{
                        left: a.cx,
                        bottom: 0,
                        height: a.row * ANNO_ROW + 8,
                      }}
                    />
                    <span
                      className={styles.annoText}
                      style={{ left: a.x, bottom: a.row * ANNO_ROW + 8 }}
                    >
                      {a.text}
                    </span>
                  </span>
                ))}
            </div>
          )}
          <div className={styles.track}>
            {activities.length === 0 && (
              <div className={styles.emptyNote}>{emptyText}</div>
            )}
            {blocks.map((b) => (
              <div
                key={b.key}
                className={`${styles.seg} ${segClass[b.cls] ?? ''}`}
                style={{ left: `${b.left}%`, width: `${b.width}%` }}
                title={`${b.appName} (${shortDuration(b.seconds)})`}
              />
            ))}
          </div>
          <div
            className={styles.labels}
            style={{ height: 44 + bottomRows * ANNO_ROW }}
          >
            {blocks
              .filter((b) => showLabel(b.width))
              .map((b) => (
                <span
                  key={b.key}
                  className={styles.label}
                  style={{ left: `${b.left}%`, width: `${b.width}%` }}
                >
                  {b.appName}
                  <small>{shortDuration(b.seconds)}</small>
                </span>
              ))}
            {annos
              .filter((a) => a.side === 'bottom')
              .map((a) => (
                <span key={`b${a.key}`}>
                  <i
                    className={styles.annoLine}
                    style={{
                      left: a.cx,
                      top: -10,
                      height: 44 + a.row * ANNO_ROW - 2,
                    }}
                  />
                  <span
                    className={styles.annoText}
                    style={{ left: a.x, top: 44 + a.row * ANNO_ROW }}
                  >
                    {a.text}
                  </span>
                </span>
              ))}
          </div>
          <div className={styles.axis}>
            <span className={styles.tick} style={{ left: 0 }}>
              {formatHMS(t0)}
            </span>
            {ticks.map((t) => (
              <span
                key={t}
                className={styles.tick}
                style={{ left: `${pct(t)}%` }}
              >
                {formatHMS(t)}
              </span>
            ))}
            <span
              className={`${styles.tick} ${styles.tickNow}`}
              style={{ left: '100%' }}
            >
              {live ? `지금 ${formatHMS(t1)}` : formatHMS(t1)}
            </span>
          </div>
        </div>
      </div>
      {live && scrolls && (
        <button
          type="button"
          className={styles.toNow}
          onClick={() => {
            const el = scrollRef.current
            if (el) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
          }}
        >
          지금으로
        </button>
      )}
    </div>
  )
}
