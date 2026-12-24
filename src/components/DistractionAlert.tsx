import { useEffect, useRef } from 'react'
import arrowRotate from '../assets/icons/arrow-rotate-left-white.svg'
import bookOpen from '../assets/icons/book-open.svg'
import mugHot from '../assets/icons/mug-hot.svg'
import type { Activity } from '../types'
import { formatHMS, formatKoreanDuration } from '../utils/format'
import styles from './DistractionAlert.module.css'

const TYPE_PREFIX = 'type:'
const FALLBACK_REASON = 'AI가 공부 목적과 다른 활동으로 판단한 프로그램이에요'

interface Props {
  activity: Activity
  /** 서버 기준 현재 시각(ms). 지속 시간 계산에 쓴다. */
  now: number
  busy: boolean
  onFocus: () => void
  onStudy: () => void
  onBreak: () => void
  onLater: () => void
  /** 설정 화면의 알림이 어떻게 보이는지 보여 주는 예시. 실제 기록에는 아무것도 반영하지 않는다. */
  preview?: boolean
}

/** Helper가 딴짓 후보를 감지하면 공부 진행 화면 위에 뜨는 알림 */
export default function DistractionAlert({
  activity,
  now,
  busy,
  onFocus,
  onStudy,
  onBreak,
  onLater,
  preview,
}: Props) {
  const primaryRef = useRef<HTMLButtonElement>(null)
  const laterRef = useRef(onLater)
  useEffect(() => {
    laterRef.current = onLater
  })

  useEffect(() => {
    primaryRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && laterRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const started = new Date(activity.startedAt).getTime()
  const seconds = Math.max(activity.durationSeconds, Math.floor((now - started) / 1000))
  // 사용자가 남긴 유형 표시(type:GAME)는 Helper의 판단 근거가 아니다.
  const reason =
    activity.reason && !activity.reason.startsWith(TYPE_PREFIX) ? activity.reason : FALLBACK_REASON

  return (
    <div className={styles.backdrop}>
      <div
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="da-title"
        aria-describedby="da-lead"
      >
        {preview && (
          <p className={styles.preview}>
            미리보기 · 예시 화면이에요. 실제 기록에는 반영되지 않아요.
          </p>
        )}
        <h2 id="da-title" className={styles.title}>
          공부와 다른 활동이 감지되었어요.
        </h2>
        <p id="da-lead" className={styles.lead}>
          지금 하고 있는 활동이 공부와 관련되어 있나요?
        </p>

        <dl className={styles.details} style={{ margin: '20px 0 0' }}>
          <div className={styles.row}>
            <dt className={styles.key}>감지된 프로그램</dt>
            <dd className={styles.val}>{activity.appName}</dd>
          </div>
          <div className={styles.row}>
            <dt className={styles.key}>지속 시간</dt>
            <dd className={styles.val}>
              {seconds < 60 ? `${seconds}초` : formatKoreanDuration(seconds)}째{' '}
              <span className={styles.valLight}>· {formatHMS(started)}부터</span>
            </dd>
          </div>
          <div className={styles.row}>
            <dt className={styles.key}>판단 근거</dt>
            <dd className={`${styles.val} ${styles.reason}`}>{reason}</dd>
          </div>
        </dl>

        <button ref={primaryRef} className={styles.primary} disabled={busy} onClick={onFocus}>
          <img src={arrowRotate} alt="" width={12} />
          다시 집중하기
        </button>
        <div className={styles.pair}>
          <button className={styles.outline} disabled={busy} onClick={onStudy}>
            <img src={bookOpen} alt="" width={15} />
            공부 중이에요
          </button>
          <button className={styles.outline} disabled={busy} onClick={onBreak}>
            <img src={mugHot} alt="" width={13} />
            휴식 시작하기
          </button>
        </div>
        <button className={styles.later} onClick={onLater}>
          나중에 확인하기
        </button>
      </div>
    </div>
  )
}
