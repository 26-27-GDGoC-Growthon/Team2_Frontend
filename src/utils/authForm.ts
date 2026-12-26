import axios from 'axios'
import { errorCode } from '../api/client'

// 백엔드 가입/재설정 요청의 비밀번호 길이 제한과 같게 둔다
export const PASSWORD_MIN = 15
export const PASSWORD_MAX = 72

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const validateEmail = (v: string): string | null =>
  !v.trim()
    ? '이메일을 입력해 주세요.'
    : EMAIL_RE.test(v.trim())
      ? null
      : '이메일 형식이 올바르지 않아요. (예: name@example.com)'

// 로그인/가입 오류를 화면에 보여 줄 한국어 문구로 바꾼다
// 서버가 내려주는 code 우선, 없으면 응답 메시지, 그래도 없으면 통용 문구
export function authErrorMessage(e: unknown): { text: string; code?: string } {
  const code = errorCode(e)
  if (code === 'INVALID_CREDENTIALS')
    return {
      code,
      text: '이메일 또는 비밀번호가 올바르지 않아요. 다시 확인해 주세요.',
    }
  if (code === 'ACCOUNT_NOT_MATCHED')
    return {
      code,
      text: '입력한 이메일과 이름이 일치하는 계정을 찾지 못했어요. 다시 확인해 주세요.',
    }
  if (code === 'RESET_LINK_INVALID')
    return {
      code,
      text: '재설정 링크가 올바르지 않거나 만료됐어요. 비밀번호 찾기를 다시 해 주세요.',
    }
  if (code === 'TOO_MANY_REQUESTS')
    return { code, text: '시도가 너무 많아요. 잠시 후 다시 시도해 주세요.' }
  if (code === 'EMAIL_ALREADY_EXISTS')
    return { code, text: '이미 가입된 이메일이에요.' }
  if (code === 'INVALID_REQUEST')
    return { code, text: '입력한 내용을 다시 확인해 주세요.' }
  if (axios.isAxiosError(e) && !e.response)
    return {
      text: '서버에 연결할 수 없어요. 인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요.',
    }
  if (axios.isAxiosError(e) && (e.response?.status ?? 0) >= 500)
    return { text: '서버에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.' }
  return {
    text: axios.isAxiosError<{ message?: string }>(e)
      ? (e.response?.data?.message ?? '요청을 처리하지 못했어요.')
      : '알 수 없는 오류가 발생했어요.',
  }
}
