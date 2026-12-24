import { useId, useState, type InputHTMLAttributes } from 'react'
import styles from './AuthField.module.css'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string
  // 입력을 마친 뒤에도 틀렸을 때 보여 주는 오류 문구
  error?: string | null
  // 평소에 보여 주는 안내 문구
  hint?: string
}

// 라벨/안내/오류가 입력칸과 연결된 입력 필드 (스크린 리더가 오류를 읽는다)
export function AuthField({ label, error, hint, className, ...input }: Props) {
  const id = useId()
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        className={`${styles.input} ${error ? styles.invalid : ''} ${className ?? ''}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...input}
      />
      {error ? (
        <p id={`${id}-err`} className={styles.error}>
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

// 비밀번호 입력: "보기/숨기기"로 입력한 내용을 확인할 수 있다
export function PasswordField(props: Omit<Props, 'type'>) {
  const [shown, setShown] = useState(false)
  return (
    <div className={styles.pwWrap}>
      <AuthField
        {...props}
        type={shown ? 'text' : 'password'}
        className={styles.pwInput}
      />
      <button
        type="button"
        className={styles.toggle}
        aria-pressed={shown}
        onClick={() => setShown((s) => !s)}
      >
        {shown ? '숨기기' : '보기'}
      </button>
    </div>
  )
}
