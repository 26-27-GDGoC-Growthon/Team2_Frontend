import type { Activity, Classification, StudyBreak } from '../../types'

export const LABEL: Record<Classification, string> = {
  STUDY_ESTIMATED: '공부',
  DISTRACTION_CANDIDATE: '딴짓',
  BREAK: '휴식',
  UNKNOWN: '미분류', // 이전에 "확인 필요"로 기록된 구간
}

export const CHOICES: Classification[] = [
  'STUDY_ESTIMATED',
  'DISTRACTION_CANDIDATE',
  'BREAK',
]

export type Scope = 'one' | 'app'

export type TimelineRow =
  | { kind: 'activity'; at: string; a: Activity }
  | { kind: 'break'; at: string; b: StudyBreak }

// 짧은 활동이 연달아 번갈아 나온 묶음. 표시만 접고, 기록과 분류는 그대로 유지
export interface FlowGroup {
  kind: 'group'
  key: string
  startedAt: string
  endedAt: string
  rows: Activity[]
  names: string[]
  seconds: number
  cls: Classification
}

// 60초 미만 활동 3개 이상이 10초 이내 간격으로 이어지면 "번갈아 사용" 한 줄로 묶는다
export const FLOW_SHORT_SECONDS = 60
export const FLOW_GAP_MS = 10_000
export const FLOW_MIN_ROWS = 3
