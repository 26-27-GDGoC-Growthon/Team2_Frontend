import axios from 'axios'
import { api } from './client'
import type { StudySession } from '../types'

// 공부 세션 관련 서버 호출을 한자리에 모은다. 아직은 "시작"과 "진행 중인 것 조회" 둘뿐이고,
// 종료+휴식+활동 기록은 Step 2.7 이후에 하나씩 추가한다.

export interface StartSessionBody {
  goal: string
  studyType: StudySession['studyType']
}

export async function startSession(body: StartSessionBody): Promise<StudySession> {
  const res = await api.post<StudySession>('/api/study-sessions', body)
  return res.data
}

// 지금 진행 중인 세션 조회. 서버 명세상 없으면 404를 돌려주므로 null로 바꿔 반환한다
// (호출 쪽에서 "진행 중이 없음" 을 바로 쓸 수 있게).
export async function getActiveSession(): Promise<StudySession | null> {
  try {
    const res = await api.get<StudySession>('/api/study-sessions/active')
    return res.data
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 404) return null
    throw err
  }
}
