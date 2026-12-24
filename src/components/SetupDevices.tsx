import { useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import type { useDevicePairing } from '../hooks/useDevicePairing'
import { isPhonePlatform } from '../types'
import { formatCountdown } from '../utils/format'
import { usePhoneConnectedEvent, usePhoneReleasedEvent } from '../hooks/usePhoneConnectedEvent'
import PhoneConnectedDialog from './PhoneConnectedDialog'
import PhoneQrDialog from './PhoneQrDialog'
import styles from './SetupDevices.module.css'

type Pairing = ReturnType<typeof useDevicePairing>

/**
 * 공부 준비 중에 기기를 연결하는 영역. 순서는 (1) 노트북 Helper를 연결(Helper의 "웹에서 연결하기" 승인, 또는 연결 코드) → (2) 연결된 뒤에 휴대폰을 QR로 연결(선택).
 * 설정 화면의 "기기 연결"(연결 관리)도 그대로 있다.
 */
export default function SetupDevices({
  helper,
  phone,
  quiet = false,
  onDialogChange,
}: {
  helper: Pairing
  phone: Pairing
  /** 다른 팝업("휴대폰을 뒤집어 주세요")이 떠 있는 동안은 연결·해제 팝업을 겹쳐 띄우지 않는다(배경이 겹쳐 어두워졌다가 밝아지는 것을 막는다) */
  quiet?: boolean
  /** QR·연결 완료·연결 해제 팝업이 떠 있는지 알린다(뒤집기 팝업이 그동안 기다리도록) */
  onDialogChange?: (open: boolean) => void
}) {
  const helpers = (helper.devices ?? []).filter((d) => !isPhonePlatform(d.platform))
  const connected = helpers.find((d) => d.status === 'CONNECTED')
  const phones = (phone.devices ?? []).filter((d) => isPhonePlatform(d.platform))
  const phoneOn = phones.find((d) => d.status === 'CONNECTED') ?? phones[0]
  // 휴대폰 단계는 Helper를 연결한 뒤에 열리지만, 이미 연결된 휴대폰은 항상 보여 준다.
  // 이미 등록된 휴대폰(지금은 신호가 없어도)이 있으면 단계를 잠그지 않는다.
  const phoneLocked = !connected && !phoneOn

  // QR은 화면 가운데 팝업으로 보여 주고, 연결되면 팝업이 체크 표시와 "연결 완료"로 바뀐다.
  const [qrOpen, setQrOpen] = useState(false)
  // QR 없이 휴대폰이 다시 연결되면(휴대폰에서 공과사를 열었을 때) 체크 표시와 "연결 완료"를 보여 준다.
  const reconnected = usePhoneConnectedEvent(phone.devices, qrOpen || quiet)
  // 휴대폰 연결이 해제되면(휴대폰에서 해제했을 때 등) 노트북에서도 체크 표시와 "연결이 해제되었어요"를 보여 준다.
  const released = usePhoneReleasedEvent(phone.devices)
  const dialogOpen =
    qrOpen || (!!released.name && !quiet && !reconnected.device) || !!reconnected.device
  // 페인트 전에 알려야 연결 완료 팝업이 닫히고 뒤집기 팝업이 뜨는 사이에 어두운 배경이 없는 화면(흰색 깜빡임)이 그려지지 않는다.
  useLayoutEffect(() => {
    onDialogChange?.(dialogOpen)
  }, [dialogOpen, onDialogChange])
  const openQr = () => {
    void phone.makeCode()
    setQrOpen(true)
  }

  return (
    <div className={styles.wrap}>
      {/* 1. 노트북 Helper */}
      <div className={styles.step}>
        <span className={`${styles.num} ${connected ? styles.done : ''}`}>
          {connected ? '✓' : 1}
        </span>
        <div className={styles.body}>
          <div className={styles.title}>
            {connected
              ? '노트북 Helper 연결됨'
              : helper.pairing && helper.active
                ? 'Helper 창에 코드 입력'
                : "Helper 창에서 '웹에서 연결하기' 누르기"}
          </div>
          {connected ? (
            <>
              <div className={styles.desc}>{connected.deviceName}</div>
              {/* 연결돼 있어도 쓸 수 있는 코드가 있으면 보여 준다 */}
              {helper.pairing && helper.active && (
                <>
                  <div className={styles.code} aria-live="polite">
                    {helper.pairing.code}
                  </div>
                  <div className={styles.meta}>
                    남은 시간 <b>{formatCountdown(helper.remaining)}</b>
                  </div>
                </>
              )}
              <button
                type="button"
                className={styles.linkBtn}
                disabled={helper.busy}
                onClick={() => void helper.revoke(connected)}
              >
                연결 해제
              </button>
            </>
          ) : helper.pairing && helper.active ? (
            <>
              <div className={styles.code} aria-live="polite">
                {helper.pairing.code}
              </div>
              <div className={styles.meta}>
                남은 시간 <b>{formatCountdown(helper.remaining)}</b>
              </div>
              <div className={styles.actions}>
                <button type="button" className={styles.btn} onClick={() => void helper.copy()}>
                  {helper.copied ? '복사했어요' : '코드 복사'}
                </button>
                <button
                  type="button"
                  className={styles.btn}
                  disabled={helper.busy}
                  onClick={() => void helper.makeCode()}
                >
                  새 코드 만들기
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.btn}
                  disabled={helper.busy}
                  onClick={() => void helper.makeCode()}
                >
                  코드로 연결하기
                </button>
                <Link to="/download" target="_blank" className={`${styles.btn} ${styles.primary}`}>
                  Helper 내려받기
                </Link>
              </div>
            </>
          )}
          {helper.message && <div className={styles.msg}>{helper.message}</div>}
        </div>
      </div>

      {/* 2. 휴대폰 QR — Helper가 연결된 뒤에 진행 */}
      <div className={`${styles.step} ${phoneLocked ? styles.locked : ''}`}>
        <span className={`${styles.num} ${phoneOn?.status === 'CONNECTED' ? styles.done : ''}`}>
          {phoneOn?.status === 'CONNECTED' ? '✓' : 2}
        </span>
        <div className={styles.body}>
          <div className={styles.title}>
            {phone.pairing && phone.active ? '휴대폰으로 QR 스캔' : '휴대폰 연결'}{' '}
            <span className={styles.opt}>선택</span>
          </div>
          {phoneLocked ? null : phoneOn && phoneOn.status === 'CONNECTED' ? (
            <>
              <div className={styles.desc}>{phoneOn.deviceName}</div>
              <button
                type="button"
                className={styles.linkBtn}
                disabled={phone.busy}
                onClick={() => void phone.revoke(phoneOn)}
              >
                연결 해제
              </button>
            </>
          ) : phoneOn ? (
            <>
              {/* 한 번 QR로 연결한 휴대폰은 등록이 유지된다. 휴대폰에서 공과사를 열면 다시 스캔하지 않아도 바로 연결된다. */}
              <div className={styles.desc}>{phoneOn.deviceName} · 대기 중</div>
              <div className={styles.notice}>휴대폰에서 공과사를 열면 QR 없이 바로 연결돼요</div>
              <div className={styles.actions}>
                <button type="button" className={styles.btn} disabled={phone.busy} onClick={openQr}>
                  새 QR로 다시 연결
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.primary}`}
                  disabled={phone.busy}
                  onClick={openQr}
                >
                  QR 코드 만들기
                </button>
              </div>
            </>
          )}
          {phone.message && <div className={styles.msg}>{phone.message}</div>}
        </div>
      </div>
      {/* 팝업은 화면 맞춤(축소) 영역 바깥에 그려야 position: fixed가 어긋나지 않는다 */}
      {createPortal(
        <>
          {qrOpen && <PhoneQrDialog phone={phone} onClose={() => setQrOpen(false)} />}
          {released.name && !qrOpen && !quiet && !reconnected.device && (
            <PhoneConnectedDialog
              name={released.name}
              title="연결이 해제되었어요"
              label="휴대폰 연결 해제"
              onClose={released.dismiss}
            />
          )}
          {reconnected.device && (
            <PhoneConnectedDialog
              name={reconnected.device.deviceName}
              onClose={reconnected.dismiss}
            />
          )}
        </>,
        document.body,
      )}
    </div>
  )
}
