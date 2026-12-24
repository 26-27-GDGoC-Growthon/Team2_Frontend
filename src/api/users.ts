import { api } from './client'
import type { User } from '../types'

// 닉네임 변경. 서버가 갱신된 User 전체를 돌려준다
export async function updateNickname(nickname: string): Promise<User> {
  const res = await api.patch<User>('/api/users/me', { nickname })
  return res.data
}

// 계정과 모든 공부 기록을 삭제한다. 되돌릴 수 없다
export async function deleteAccount(): Promise<void> {
  await api.delete('/api/users/me')
}
