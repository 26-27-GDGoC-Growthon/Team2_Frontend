import type { Activity, Classification } from '../../types'
import {
  FLOW_GAP_MS,
  FLOW_MIN_ROWS,
  FLOW_SHORT_SECONDS,
  type FlowGroup,
  type TimelineRow,
} from './types'

// 활동과 휴식을 시작 시각 순으로 모은 목록에서, 연달아 번갈아 쓴 짧은 구간을 한 묶음으로 접는다
export function groupTimeline(
  rows: TimelineRow[],
): (TimelineRow | FlowGroup)[] {
  const out: (TimelineRow | FlowGroup)[] = []
  let run: Activity[] = []
  const flush = () => {
    if (run.length >= FLOW_MIN_ROWS) {
      const secs: Partial<Record<Classification, number>> = {}
      for (const a of run)
        secs[a.effectiveClassification] =
          (secs[a.effectiveClassification] ?? 0) + a.durationSeconds
      const cls = Object.entries(secs).sort(
        (x, y) => y[1]! - x[1]!,
      )[0][0] as Classification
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
    if (
      prev &&
      new Date(a.startedAt).getTime() - new Date(prev.endedAt).getTime() >
        FLOW_GAP_MS
    )
      flush()
    run.push(a)
  }
  flush()
  return out
}
