import { Link } from 'react-router-dom'
import styles from './Brand.module.css'

// 모든 화면이 같이 쓰는 로고: 공|사 표시 + "공과사"
// 눌러서 홈으로 간다. light=true면 어두운 배경 위에서 흰색으로
export default function Brand({
  light = false,
  className = '',
  tabIndex,
}: {
  light?: boolean
  className?: string
  tabIndex?: number
}) {
  return (
    <Link
      to="/"
      className={`${styles.brand} ${light ? styles.light : ''} ${className}`}
      aria-label="공과사 홈"
      tabIndex={tabIndex}
    >
      <span className={styles.mark}>
        공<i />사
      </span>
      <span className={styles.name}>공과사</span>
    </Link>
  )
}
