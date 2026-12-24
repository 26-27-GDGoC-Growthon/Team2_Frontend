import type { Activity } from '../../types'
import { formatHM, formatHMS } from '../../utils/format'

// 반올림 분 표기. 긴 통계용
export const mins = (sec: number) => `${Math.round(sec / 60)}분`

// 시각 입력칸용 'HH:MM'
export const hm = (iso: string) => formatHM(new Date(iso).getTime())

// 화면 표시용 'HH:MM:SS'
export const hms = (iso: string) => formatHMS(new Date(iso).getTime())

// 활동 구간 범위 'HH:MM:SS~HH:MM:SS'
export const range = (a: Activity) => `${hms(a.startedAt)}~${hms(a.endedAt)}`
