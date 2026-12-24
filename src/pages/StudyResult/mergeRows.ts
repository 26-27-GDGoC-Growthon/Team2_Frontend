import type { Activity, Classification } from '../../types'
import { displayName } from '../../utils/format'
import type { FlowRow, Row } from './types'

// 시간순 기록. 15초 단위 기록이 줄줄이 늘어서지 않게 이어지는 같은 프로그램과 같은 분류는 한 줄로 합친다
export function mergeRows(list: Activity[]): Row[] {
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

// 짧은 구간이 여러 개 이어지는 부분(번갈아 쓰는 작업 흐름)을 한 줄로 접어 보여 준다
const FLOW_SHORT_SECONDS = 60
const FLOW_MIN_ROWS = 3
const FLOW_MAX_GAP_MS = 10_000

export function groupFlows(rows: Row[]): (Row | FlowRow)[] {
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
