import { create } from 'zustand'
import { getNotificationSettings } from '../api/settings'

// 로그인한 사용자가 AI 판단 동의 화면(소셜 가입 직후)을 아직 거치지 않았는지
// null은 아직 모른다(조회 전)
interface ConsentState {
  pending: boolean | null
  load: () => Promise<void>
  resolve: () => void
  reset: () => void
}

export const useConsentStore = create<ConsentState>()((set) => ({
  pending: null,
  load: async () => {
    try {
      set({
        pending: (await getNotificationSettings()).consentPending === true,
      })
    } catch {
      // 조회하지 못해도 화면을 막지 않는다
      set({ pending: false })
    }
  },
  resolve: () => set({ pending: false }),
  reset: () => set({ pending: null }),
}))
