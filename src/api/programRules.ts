import { api } from './client'
import type { Classification } from '../types'

// 사용자별 프로그램 분류 규칙. 서버 AI 판정보다 우선.
export interface ProgramRule {
  id: string
  programName: string
  classification: Classification
}

export async function listProgramRules(): Promise<ProgramRule[]> {
  const res = await api.get<ProgramRule[]>('/api/users/me/program-rules')
  return res.data
}

export async function createProgramRule(
  programName: string,
  classification: Classification,
): Promise<ProgramRule> {
  const res = await api.post<ProgramRule>('/api/users/me/program-rules', {
    programName,
    classification,
  })
  return res.data
}

export async function deleteProgramRule(id: string): Promise<void> {
  await api.delete(`/api/users/me/program-rules/${id}`)
}
