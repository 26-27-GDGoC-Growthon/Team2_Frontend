import { api } from './client'
import type { PollResult } from '../utils/longPollClient'

// 로그인한 사용자 토큰으로 실시간 알림(롱 폴링)을 구독한다.
// 노트북이 공부 세션 상태가 바뀔 때 다른 기기(휴대폰 등)와 즉시 동기화되도록 쓴다
export const realtimeEvents = (since: number | null, signal: AbortSignal) =>
  api
    .get<PollResult>('/api/realtime/events', { params: { since }, signal })
    .then((r) => r.data)
