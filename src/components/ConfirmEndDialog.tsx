import { useEffect, useRef } from 'react'
import styles from './PhoneQrDialog.module.css'

/** "공부를 종료할까요?"를 한 번 묻는 팝업. 노트북과 휴대폰이 각자 따로 띄운다(서로 동기화하지 않는다). */
export default function ConfirmEndDialog({
  onCancel,
  onConfirm,
  busy = false,
}: {
  onCancel: () => void
  onConfirm: () => void
  busy?: boolean
}) {
  const cancelRef = useRef(onCancel)
  const cancelBtn = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef(onConfirm)
  const busyRef = useRef(busy)
  useEffect(() => {
    cancelRef.current = onCancel
    confirmRef.current = onConfirm
    busyRef.current = busy
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelRef.current()
      // 엔터 = 공부 종료. 다만 Tab으로 "취소"에 포커스를 옮긴 뒤 누른 엔터는 그 버튼의 동작(취소)을 따른다.
      // 이 창을 연 엔터 키를 계속 누르고 있을 때(반복 입력)는 무시한다.
      if (e.key === 'Enter' && !e.isComposing) {
        if (document.activeElement === cancelBtn.current) return // 브라우저가 취소 버튼을 누른 것으로 처리한다
        e.preventDefault()
        if (!e.repeat && !busyRef.current) confirmRef.current()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className={styles.backdrop} data-stacked-dialog onClick={onCancel}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="공부 종료 확인"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className={styles.title}>공부를 종료할까요?</h2>
        <p className={styles.note} style={{ marginTop: 8 }}>
          종료하면 지금까지의 공부가 기록돼요.
        </p>
        <div className={styles.actions}>
          <button ref={cancelBtn} type="button" className={styles.btn} onClick={onCancel}>
            취소
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.primary}`}
            autoFocus
            disabled={busy}
            onClick={onConfirm}
          >
            공부 종료
          </button>
        </div>
      </div>
    </div>
  )
}
