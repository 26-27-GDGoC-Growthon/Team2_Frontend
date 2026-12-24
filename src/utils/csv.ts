import type { StudySession } from '../types'
import { studySecondsOf, studyTypeLabel } from './format'

const escape = (v: string | number) => {
  const s = String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// 공부 기록(세션) 목록을 CSV 텍스트로 만든다. 엑셀에서 한글이 깨지지 않도록 BOM을 붙인다
export function sessionsToCsv(sessions: StudySession[], now = Date.now()): string {
  const header = [
    '시작',
    '종료',
    '목적',
    '공부 유형',
    '상태',
    '공부 시간(분)',
    '딴짓 후보(번)',
  ]
  const rows = sessions.map((s) => [
    s.startedAt,
    s.endedAt ?? '',
    s.goal,
    studyTypeLabel[s.studyType] ?? s.studyType,
    s.status === 'COMPLETED' ? '완료' : '진행 중',
    Math.round(studySecondsOf(s, now) / 60),
    s.distractionCount,
  ])
  return '\uFEFF' + [header, ...rows].map((r) => r.map(escape).join(',')).join('\r\n')
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
