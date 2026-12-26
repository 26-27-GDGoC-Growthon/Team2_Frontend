import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getActiveSession, restartSessionClock, updateSession } from '../api/study'
import { holdRemoteSessionStart } from '../hooks/useRemoteSessionStart'
import type { StudyType } from '../types'
import ConnectedCheck from './ConnectedCheck'
import FlipMotion from './FlipMotion'
import styles from './PhoneQrDialog.module.css'

/**
 * 휴대폰이 연결된 상태에서 "공부 시작하기"를 누르면, 노트북에 "휴대폰을 뒤집어 내려놓아 주세요"를 보여 준다.
 * 휴대폰을 뒤집어 공부가 시작되면(진행 중인 세션이 생기면) 체크 표시를 보여 준 뒤 공부 화면으로 넘어간다.
 */
export default function PhoneFlipDialog({
  onClose,
  lockedAt,
  onStartNow,
  goal,
  studyType,
}: {
  onClose: () => void
  /** 휴대폰 화면이 꺼진(잠긴) 시각. 잠긴 휴대폰은 뒤집어도 센서 신호가 없으므로 노트북이 대신 시작을 정한다. */
  lockedAt?: string | null
  /** 뒤집지 않고(또는 잠긴 채 내려놓은 것으로 보고) 지금 공부를 시작한다 */
  onStartNow: () => void
  /** 노트북에서 고른 설정. 휴대폰이 시작한 세션에 이 값을 덮어쓴다 */
  goal: string
  studyType: StudyType
}) {
  const navigate = useNavigate()
  const [startedId, setStartedId] = useState<number | null>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => holdRemoteSessionStart(), [])

  // 잠금: 이 팝업이 열려 있는 동안 휴대폰이 잠기면(= 화면을 끄고 내려놓음) 5초 뒤 자동으로 시작한다(그 사이 켜지거나 취소하면 멈춤).
  // (이 팝업이 열리기 전에 이미 잠겨 있던 휴대폰은 뒤집었는지 알 수 없으므로 이 팝업을 띄우지 않는다. 공부 시작하기 버튼으로 직접 시작한다.)
  const LOCK_START_S = 5
  const [lockSeen, setLockSeen] = useState<number | null>(null)
  const [tick, setTick] = useState(() => Date.now())
  const startNowRef = useRef(onStartNow)
  useEffect(() => {
    startNowRef.current = onStartNow
  })
  useEffect(() => {
    if (!lockedAt) {
      setLockSeen(null)
      return
    }
    if (lockSeen === null) {
      const now = Date.now()
      setTick(now) // 카운트다운이 5초에서 시작하도록 현재 시각을 함께 맞춘다
      setLockSeen(now)
    }
  }, [lockedAt, lockSeen])
  useEffect(() => {
    if (lockSeen === null) return
    const t = window.setInterval(() => setTick(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [lockSeen])
  const autoLeft = lockSeen === null ? null : Math.max(0, LOCK_START_S - (tick - lockSeen) / 1000)
  useEffect(() => {
    if (autoLeft === 0) startNowRef.current()
  }, [autoLeft])

  useEffect(() => {
    if (startedId !== null) return
    let alive = true
    const t = window.setInterval(() => {
      getActiveSession()
        .then((s) => alive && s && setStartedId(s.id))
        .catch(() => undefined) // 진행 중인 세션이 없으면 404 — 계속 기다린다
    }, 1000)
    return () => {
      alive = false
      window.clearInterval(t)
    }
  }, [startedId])

  useEffect(() => {
    if (startedId === null) return
    // "공부를 시작하였습니다."를 보여 준 뒤부터 진짜 시작: 보여 주는 동안 흐른 시간이 타이머에 들어가지 않게 시작 시각을 지금으로 맞추고 이동한다.
    let cancelled = false
    const t = window.setTimeout(() => {
      // 휴대폰은 자기에게 남아 있던 설정으로 시작하므로 노트북에서 고른 값으로 바꾼다.
      void updateSession(startedId, { goal, studyType })
        .catch(() => undefined)
        .then(() => restartSessionClock(startedId))
        .catch(() => undefined) // 맞추지 못해도(예: 이미 오래됨) 그냥 이동한다
        .then(() => !cancelled && navigate(`/study/session/${startedId}`))
    }, 1600)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [startedId, navigate, goal, studyType])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // 시작을 감지하면 팝업 상자 없이 체크 표시와 "공부를 시작하였습니다."만 화면 가운데에 보여 준다.
  if (startedId !== null) {
    return (
      <div className={styles.flashFull}>
        <ConnectedCheck title="공부를 시작하였습니다." />
      </div>
    )
  }

  return (
    <div className={styles.backdrop} data-flip-dialog onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="휴대폰 뒤집기"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className={styles.title}>
          {lockedAt ? '휴대폰이 잠겼어요' : '휴대폰을 뒤집어 내려놓아 주세요'}
        </h2>
        {lockedAt ? (
          <p className={styles.note} role="status">
            {`화면을 끄고 내려놓은 것으로 보고 ${Math.ceil(autoLeft ?? LOCK_START_S)}초 뒤 공부를 시작해요.`}
          </p>
        ) : (
          <div style={{ display: 'grid', placeItems: 'center', marginTop: 8 }}>
            <FlipMotion />
          </div>
        )}
        <div className={styles.actions}>
          {lockedAt && autoLeft === null && (
            <button
              type="button"
              className={`${styles.btn} ${styles.primary}`}
              onClick={onStartNow}
            >
              지금 시작하기
            </button>
          )}
          {!lockedAt && (
            <button type="button" className={styles.btn} onClick={onStartNow}>
              뒤집지 않고 시작
            </button>
          )}
          <button type="button" className={styles.btn} autoFocus onClick={onClose}>
            {lockedAt ? '취소' : '내용 수정하기'}
          </button>
        </div>
      </div>
    </div>
  )
}
