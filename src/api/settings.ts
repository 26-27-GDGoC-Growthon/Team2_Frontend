import { api } from './client'
import type { NotificationSettings } from '../types'

// 알림/보관 설정 로컬 스텁
// Team2 백엔드에 /api/settings/notifications가 아직 없어 프런트에서 임시 제공한다
// 백엔드가 붙으면 아래 두 함수의 본문을 axios 호출로 교체하면 된다
const STORAGE_KEY = 'gg-notification-settings'

const DEFAULTS: NotificationSettings = {
  enabled: true,
  firstAlertSeconds: 30,
  repeatAlertSeconds: 60,
  retentionMonths: 0,
  programCheckConsent: false,
  programCheckConsentAt: null,
  consentPending: false,
  contentCheckConsent: false,
  contentCheckConsentAt: null,
}

function readLocal(): NotificationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULTS
    const parsed = JSON.parse(raw) as Partial<NotificationSettings>
    return { ...DEFAULTS, ...parsed }
  } catch {
    return DEFAULTS
  }
}

function writeLocal(next: NotificationSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // 저장 실패는 조용히 무시한다. 다음 접속에선 기본값으로 복귀한다
  }
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
  return readLocal()
}

export async function updateNotificationSettings(
  patch: Partial<NotificationSettings>,
): Promise<NotificationSettings> {
  const next = { ...readLocal(), ...patch }
  writeLocal(next)
  return next
}

// 사용자의 모든 활동(프로그램 사용) 기록을 삭제한다. 공부 세션은 남는다
// 백엔드 ActivityDataController의 DELETE /api/activities에 1:1 대응
export const deleteAllActivities = () =>
  api.delete<{ deleted: number }>('/api/activities').then((r) => r.data)
