import type { Classification } from '../../types'

export interface Row {
  key: number
  appName: string
  startMs: number
  endMs: number
  seconds: number
  cls: Classification
  confirmed: boolean
}

export interface FlowRow {
  flow: true
  key: number
  startMs: number
  endMs: number
  seconds: number
  names: string[]
  rows: Row[]
  cls: Classification
}

// 분류별 점 색상 토큰
export const DOT: Record<Classification, string> = {
  STUDY_ESTIMATED: 'var(--cls-study)',
  DISTRACTION_CANDIDATE: 'var(--cls-distraction)',
  UNKNOWN: 'var(--cls-check)',
  BREAK: 'var(--cls-break)',
}
