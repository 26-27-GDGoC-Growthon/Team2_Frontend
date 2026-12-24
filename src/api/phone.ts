import axios from 'axios'
import { baseURL } from './client'
import type { SensorState, StudySession, StudyType } from '../types'
import type { PollResult } from '../utils/longPollClient'

const KEY = 'gg-phone'

/** 이 휴대폰이 연결 코드로 등록한 기기 정보. 기기 토큰은 이 브라우저(localStorage)에만 있다. */
export interface PhoneIdentity {
  deviceId: number
  token: string
  name: string
  /** QR을 만든 계정의 닉네임(로그인 없이 이 계정으로 연결됐다는 표시용) */
  nickname?: string
}

export function getPhone(): PhoneIdentity | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as PhoneIdentity | null
    return v && typeof v.token === 'string' && typeof v.deviceId === 'number' ? v : null
  } catch {
    return null
  }
}
export const setPhone = (p: PhoneIdentity) => localStorage.setItem(KEY, JSON.stringify(p))
export const clearPhone = () => localStorage.removeItem(KEY)

/** User-Agent에서 기기 종류와 보여 줄 이름을 만든다. */
export function describePhone(ua: string = navigator.userAgent): {
  platform: 'IOS' | 'ANDROID'
  name: string
} {
  if (/iPhone|iPod/i.test(ua)) return { platform: 'IOS', name: 'iPhone' }
  const model = /Android[^;)]*;\s*([^;)]+)/i.exec(ua)?.[1]?.trim()
  return { platform: 'ANDROID', name: model && model.length > 2 ? model : 'Android 휴대폰' }
}

const phoneApi = axios.create({ baseURL })
phoneApi.interceptors.request.use((config) => {
  const p = getPhone()
  if (p) config.headers.Authorization = `Bearer ${p.token}`
  return config
})
// 토큰이 폐기되면(노트북에서 연결 해제) 이 휴대폰의 연결 정보도 지운다.
phoneApi.interceptors.response.use(
  (r) => r,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) clearPhone()
    return Promise.reject(error)
  },
)

export const confirmPhone = (code: string) => {
  const { platform, name } = describePhone()
  return axios
    .post<{ deviceId: number; deviceToken: string; nickname?: string | null }>(
      `${baseURL}/api/device-pairings/confirm`,
      {
        code,
        deviceName: name,
        platform,
      },
    )
    .then((r) => ({
      deviceId: r.data.deviceId,
      token: r.data.deviceToken,
      name,
      nickname: r.data.nickname ?? undefined,
    }))
}

export const phoneHeartbeat = (id: number, sensor: SensorState | null) =>
  phoneApi
    .post<{ laptopConnected: boolean }>(`/api/devices/${id}/heartbeat`, {
      ...(sensor ? { sensor } : {}),
      hidden: document.visibilityState === 'hidden', // 가려진 채 타이머가 도는 브라우저에서 잠금 표시가 지워지지 않게
    })
    .then((r) => r.data)
/**
 * 화면이 꺼지거나 브라우저가 가려질 때 마지막으로 "가려졌어요"를 알린다. 이 뒤로 페이지가 멈추므로 keepalive로 보낸다.
 * 노트북은 이 신호로 "휴대폰을 잠갔다"를 알아차린다(잠긴 휴대폰은 센서 신호를 보낼 수 없다).
 */
export function phoneHiddenBeacon(id: number) {
  const p = getPhone()
  if (!p) return
  void fetch(`${baseURL}/api/devices/${id}/heartbeat`, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.token}` },
    body: JSON.stringify({ hidden: true }),
  }).catch(() => undefined)
}
/** 실시간 알림(롱 폴링): 서버가 새 이벤트가 생길 때까지 최대 약 20초 붙들어 두므로 시간 제한을 넉넉히 둔다. */
export const phoneRealtimeEvents = (since: number | null, signal: AbortSignal) =>
  phoneApi
    .get<PollResult>('/api/realtime/events', {
      params: since === null ? undefined : { since },
      timeout: 35_000,
      signal,
    })
    .then((r) => r.data)
export const phoneDisconnect = (id: number) => phoneApi.delete(`/api/devices/${id}`)
export const phoneActiveSession = () =>
  phoneApi.get<StudySession>('/api/study-sessions/active').then((r) => r.data)
export const phoneListSessions = () =>
  phoneApi.get<StudySession[]>('/api/study-sessions').then((r) => r.data)
export const phoneCreateSession = (goal: string, studyType: StudyType) =>
  phoneApi.post<StudySession>('/api/study-sessions', { goal, studyType }).then((r) => r.data)
export const phonePauseSession = (id: number) =>
  phoneApi.post<StudySession>(`/api/study-sessions/${id}/pause`).then((r) => r.data)
export const phoneResumeSession = (id: number) =>
  phoneApi.post<StudySession>(`/api/study-sessions/${id}/resume`).then((r) => r.data)
/** endedAgoMs: 종료 버튼을 누른 때가 지금보다 몇 ms 전인지(확인 창을 띄워 둔 시간은 공부로 세지 않는다). */
export const phoneCompleteSession = (id: number, endedAgoMs = 0) =>
  phoneApi
    .post<StudySession>(`/api/study-sessions/${id}/complete`, { endedAgoMs })
    .then((r) => r.data)
/** 노트북이 지금 공부 준비 화면에 있는지(휴대폰은 이때만 뒤집어서 공부를 시작한다). */
export const phoneStudyPrepState = () =>
  phoneApi.get<{ preparing: boolean; flip: boolean }>('/api/study-prep').then((r) => r.data)
export const phoneStudyPrep = () => phoneStudyPrepState().then((r) => r.preparing)
