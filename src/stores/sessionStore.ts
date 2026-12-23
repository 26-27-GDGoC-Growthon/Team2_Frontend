import { create } from 'zustand'
import type { StudySession } from '../types'

// 현재 진행 중인 공부 세션 하나를 전역으로 들고 있는다.
// persist는 하지 않는다 — 새로고침 뒤에는 서버의 getActiveSession으로 다시 받는 쪽이 정확하다
// (서버와 로컬 상태가 서로 다르면 로컬이 쉽게 어긋나기 때문).
interface SessionState {
  session: StudySession | null
  setSession(s: StudySession | null): void
  clear(): void
}

export const useSessionStore = create<SessionState>()((set) => ({
  session: null,
  setSession: (s) => set({ session: s }),
  clear: () => set({ session: null }),
}))
