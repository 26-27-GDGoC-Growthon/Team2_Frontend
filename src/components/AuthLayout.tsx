import type { ReactNode } from 'react'
import Brand from './Brand'
import styles from './AuthLayout.module.css'

const POINTS = [
  ['프로그램 이름과 사용 시간만 기록해요', '화면과 입력 내용은 수집하지 않아요.'],
  ['딴짓이 길어지면 알려 드려요', '공부인지 딴짓인지는 AI가 판단하고, 틀리면 직접 고칠 수 있어요.'],
  ['휴대폰을 뒤집으면 타이머가 시작돼요', '노트북과 연결해 공부에 바로 들어가요.'],
]

/** 로그인·회원가입이 함께 쓰는 화면: 왼쪽 서비스 소개(넓은 화면에서만), 오른쪽 폼. */
export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className={styles.page}>
      <aside className={styles.brand} aria-hidden="true">
        <Brand light className={styles.brandLogo} tabIndex={-1} />
        <div>
          <p className={styles.headline}>
            공부한 시간을
            <br />
            정직하게 기록해요
          </p>
          <ul className={styles.points}>
            {POINTS.map(([head, body]) => (
              <li key={head}>
                <b>{head}</b>
                <span>{body}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className={styles.small}>공부 시간 관리 서비스</p>
      </aside>

      <main className={styles.formSide}>
        <Brand className={styles.homeLink} />
        <div className={styles.formWrap}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
          {children}
          <div className={styles.footer}>{footer}</div>
        </div>
      </main>
    </div>
  )
}
