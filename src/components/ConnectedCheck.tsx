import type { ReactNode } from 'react'
import styles from './ConnectedCheck.module.css'

// "연결 완료" 표시: 체크 표시가 그려지는 애니메이션과 제목, 부제목
// 노트북 팝업과 전체 화면 플래시가 같은 모양을 쓴다
// prefers-reduced-motion이면 움직임 없이 완성된 체크만 보인다
export default function ConnectedCheck({
  title = '연결 완료',
  subtitle,
  floating = false,
  children,
}: {
  title?: string
  subtitle?: string
  // true면 버튼을 체크/제목 아래에 띄워 얹는다. 버튼이 있어도 없어도 체크 위치가 같게
  floating?: boolean
  children?: ReactNode
}) {
  return (
    <div className={styles.done} role="status">
      <svg className={styles.check} viewBox="11 14 30 24" aria-hidden="true">
        <path className={styles.tick} fill="none" d="M13.5 27l8 8 16-18" />
      </svg>
      <h2 className={styles.doneTitle}>{title}</h2>
      {subtitle && <p className={styles.doneName}>{subtitle}</p>}
      {children && (
        <div className={floating ? styles.actions : undefined}>{children}</div>
      )}
    </div>
  )
}
