import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import styles from './AuthLayout.module.css'

type Props = {
  title: string
  subtitle?: string
  children: ReactNode
  // 폼 아래 보조 문구 자리(ex)"아직 계정이 없으신가요?")
  footer?: ReactNode
}

// 로그인,회원가입이 공유하는 2단 레이아웃.
// 왼쪽은 브랜드 패널(진한 초록), 오른쪽은 폼 영역으로 배치함
// 좁은 화면에선 왼쪽 패널이 상단 배너로 축소되게 처리함
export default function AuthLayout({ title, subtitle, children, footer }: Props) {
  return (
    <div className={styles.page}>
      <aside className={styles.brand}>
        <Link to="/" className={styles.brandTitle}>공과사</Link>
        <p className={styles.brandLead}>
          타이머 시간 말고,
          <br />
          진짜 공부 시간.
        </p>
      </aside>
      <main className={styles.formWrap}>
        <div className={styles.formInner}>
          <h1 className={styles.h1}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          {children}
          {footer && <div className={styles.footer}>{footer}</div>}
        </div>
      </main>
    </div>
  )
}
