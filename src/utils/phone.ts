import { isPhonePlatform, type Device } from '../types'

/**
 * 휴대폰에서 공과사 화면이 지금 열려 있는지. 이때만 뒤집어서 공부를 시작할 수 있다.
 * 열려 있는 휴대폰은 15초마다 신호를 보내므로 최근 35초 안에 신호가 있어야 열린 것으로 본다.
 */
export const isPhoneOpen = (d: Device) =>
  isPhonePlatform(d.platform) &&
  d.status === 'CONNECTED' &&
  !d.hiddenAt &&
  !!d.lastSeenAt &&
  Date.now() - new Date(d.lastSeenAt).getTime() < 35_000
