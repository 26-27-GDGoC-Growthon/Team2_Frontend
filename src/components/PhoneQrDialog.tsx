import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import type { useDevicePairing } from '../hooks/useDevicePairing'
import { isPhonePlatform } from '../types'
import { formatCountdown } from '../utils/format'
import styles from './PhoneQrDialog.module.css'

type Pairing = ReturnType<typeof useDevicePairing>

// 휴대폰 연결 QR을 화면 가운데 팝업으로 보여 준다
// 열 때 이미 등록돼 있던 휴대폰은 무시하고, 팝업이 열린 뒤 새로 등록된 휴대폰만 "연결됨"으로 본다
// 연결되면 간단한 확인 메시지를 1.5초 보여 주고 자동으로 닫힌다
export default function PhoneQrDialog({
  phone,
  onClose,
}: {
  phone: Pairing
  onClose: () => void
}) {
  const [baseline] = useState(
    () =>
      new Set(
        (phone.devices ?? [])
          .filter((d) => isPhonePlatform(d.platform))
          .map((d) => d.id),
      ),
  )
  const found = (phone.devices ?? []).find(
    (d) => isPhonePlatform(d.platform) && !baseline.has(d.id),
  )
  // 연결을 한 번 알아차리면 그 뒤 휴대폰 목록에서 사라져도 "연결 완료" 화면을 유지한다
  const [seen, setSeen] = useState<typeof found | null>(null)
  useEffect(() => {
    if (found && !seen) setSeen(found)
  }, [found, seen])
  const connected = seen ?? found

  const url = phone.pairing
    ? `${window.location.origin}/m?code=${phone.pairing.code}`
    : null
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    if (!url || !phone.active || connected) {
      setQr(null)
      return
    }
    let alive = true
    QRCode.toDataURL(url, { margin: 1, width: 640, errorCorrectionLevel: 'M' })
      .then((u) => alive && setQr(u))
      .catch(() => alive && setQr(null))
    return () => {
      alive = false
    }
  }, [url, phone.active, connected])

  // 팝업이 열려 있는데 연결 코드가 없으면(없거나 만료·실패) 새 코드를 한 번 만든다
  const retried = useRef(false)
  useEffect(() => {
    if (connected || phone.pairing || phone.busy || retried.current) return
    retried.current = true
    void phone.makeCode()
  })

  // 연결되면 잠깐 보여 준 뒤 닫는다
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    if (!connected) return
    const t = window.setTimeout(() => closeRef.current(), 1500)
    return () => window.clearTimeout(t)
  }, [connected])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const local = ['localhost', '127.0.0.1', '[::1]'].includes(
    window.location.hostname,
  )
  const expired = !!phone.pairing && !phone.active

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={connected ? '휴대폰 연결 완료' : '휴대폰 연결 QR'}
        onClick={(e) => e.stopPropagation()}
      >
        {connected ? (
          <>
            <div className={styles.done} aria-hidden="true">
              ✓
            </div>
            <h2 className={styles.title}>휴대폰 연결 완료</h2>
            <p className={styles.sub}>{connected.deviceName}</p>
            <div className={styles.actions}>
              <button
                type="button"
                className={`${styles.btn} ${styles.primary}`}
                autoFocus
                onClick={onClose}
              >
                확인
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className={styles.title}>휴대폰 카메라로 스캔하세요</h2>
            <div className={styles.qrBox}>
              {qr ? (
                <img className={styles.qr} src={qr} alt="휴대폰으로 연결하는 QR 코드" />
              ) : expired ? (
                <span className={styles.note}>QR이 만료됐어요</span>
              ) : (
                <span className={styles.note}>QR을 만드는 중…</span>
              )}
            </div>
            {phone.active && (
              <div className={styles.timer}>
                남은 시간 {formatCountdown(phone.remaining)}
              </div>
            )}
            {local && (
              <p className={styles.warn}>
                지금은 이 컴퓨터에서만 열리는 주소(localhost)라 휴대폰에서 QR이
                열리지 않아요. 배포된 주소로 열어 주세요.
              </p>
            )}
            {phone.message && <p className={styles.warn}>{phone.message}</p>}
            <div className={styles.actions}>
              {expired && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.primary}`}
                  disabled={phone.busy}
                  onClick={() => void phone.makeCode()}
                >
                  새 QR 만들기
                </button>
              )}
              <button
                type="button"
                className={styles.btn}
                autoFocus={!expired}
                onClick={onClose}
              >
                닫기
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
