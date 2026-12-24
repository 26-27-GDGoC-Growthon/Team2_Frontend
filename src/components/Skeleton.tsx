import styles from './Skeleton.module.css'

// 로딩 자리에 쓰는 shimmer 블록. 크기와 라운드를 호출 측에서 지정한다.

interface Props {
  width?: number | string
  height?: number | string
  radius?: number | string
  className?: string
}

export default function Skeleton({ width, height, radius, className }: Props) {
  return (
    <span
      className={
        className ? `${styles.skeleton} ${className}` : styles.skeleton
      }
      style={{ width, height, borderRadius: radius }}
      aria-hidden
    />
  )
}
