import { api } from './client'
import type { NotificationSettings } from '../types'

// 알림/보관 설정과 AI 판단 동의
export const getNotificationSettings = () =>
  api.get<NotificationSettings>('/api/settings/notifications').then((r) => r.data)

// 보낸 항목만 바뀌고, 서버가 갱신된 설정 전체를 돌려준다
export const updateNotificationSettings = (patch: Partial<NotificationSettings>) =>
  api
    .patch<NotificationSettings>('/api/settings/notifications', patch)
    .then((r) => r.data)

// 사용자의 모든 활동(프로그램 사용) 기록을 삭제한다. 공부 세션은 남는다
// 백엔드 ActivityDataController의 DELETE /api/activities에 1:1 대응
export const deleteAllActivities = () =>
  api.delete<{ deleted: number }>('/api/activities').then((r) => r.data)
