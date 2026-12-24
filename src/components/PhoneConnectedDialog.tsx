import { useEffect, useRef } from 'react'
import ConnectedCheck from './ConnectedCheck'
import styles from './PhoneQrDialog.module.css'

/** 휴대폰이 (QR 없이) 다시 연결됐을 때 노트북 화면 가운데에 체크 표시와 "연결 완료"를 보여 주고 잠시 뒤 닫는다. */
export default function PhoneConnectedDialog({
  name,
  onClose,
  title = '연결 완료',
  label = '휴대폰 연결 완료',
}: {
  name: string
  onClose: () => void
  /** 체크 아래 제목(기본 "연결 완료"). 연결 해제 안내에는 "연결이 해제되었어요"를 쓴다 */
  title?: string
  label?: string
}) {
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    const t = window.setTimeout(() => closeRef.current(), title ? 3200 : 1500) // 연결 완료는 체크가 다 그려지고(0.7초) 완성된 모습이 보일 만큼, 안내 문구가 있는 팝업은 읽을 시간을 준다
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('keydown', onKey)
    }
  }, [title])
  return (
    <div className={styles.backdrop} data-stacked-dialog onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <ConnectedCheck title={title} subtitle={name}>
          <button
            type="button"
            className={`${styles.btn} ${styles.doneBtn}`}
            autoFocus
            onClick={onClose}
          >
            확인
          </button>
        </ConnectedCheck>
      </div>
    </div>
  )
}
