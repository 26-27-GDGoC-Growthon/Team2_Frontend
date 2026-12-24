import { api } from './client'
import type { User } from '../types'

// 닉네임 변경. 서버가 갱신된 User 전체를 돌려준다
export async function updateNickname(nickname: string): Promise<User> {
  const res = await api.patch<User>('/api/users/me', { nickname })
  return res.data
}

// 계정과 모든 공부 기록을 삭제한다. 되돌릴 수 없다
// 서버 측 세션을 끊는다(토큰 무효화). 실패해도 클라이언트는 그냥 토큰만 비워도 된다
export const logout = () => api.post('/api/auth/logout')

export async function deleteAccount(): Promise<void> {
  await api.delete('/api/users/me')
}
