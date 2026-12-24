import { useRef, useState } from 'react'
import styles from './SwipeUpCover.module.css'

/**
 * 시작 덮개. iOS는 탭(click)만 센서 권한 요청을 허용하고 스와이프(끌어 올리기)는 사용자 동작으로 인정하지 않아서,
 * 큰 시작 버튼을 탭하면 그 click 안에서 onUnlock을 한 번 부르고 덮개를 위로 걷어 낸다.
 */
export default function SwipeUpCover({
  onUnlock,
  onGone,
}: {
  onUnlock: () => void
  /** 위로 다 올라가 화면에서 사라진 뒤(이때부터 덮개를 치워도 된다) */
  onGone?: () => void
}) {
  const [open, setOpen] = useState(false)
  const fired = useRef(false)

  const fire = () => {
    if (fired.current) return
    fired.current = true
    setOpen(true)
    onUnlock() // click 안에서 바로 불러야 iOS가 권한 요청을 허용한다
    window.setTimeout(() => onGone?.(), 420) // 올라가는 동안은 덮개(와 아래 막대)를 지우지 않는다
  }

  return (
    <div className={styles.cover} style={{ transform: open ? 'translateY(-100%)' : 'none' }}>
      <div className={styles.inner}>
        <p className={styles.text}>뒤집기 감지를 켤게요</p>
        <p className={styles.sub}>버튼을 누르면 센서 권한을 물어봐요. 허용해 주세요.</p>
        <button type="button" className={styles.btn} onClick={fire}>
          시작하기
        </button>
      </div>
      <span className={styles.grabber} aria-hidden="true" />
    </div>
  )
}
