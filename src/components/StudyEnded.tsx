import { useEffect, useRef } from 'react'
import ConnectedCheck from './ConnectedCheck'
import styles from './StudyEnded.module.css'

/** 공부가 끝났을 때 체크 표시와 "공부를 종료하였습니다."를 잠깐 보여 준 뒤 결과 화면으로 넘어간다. */
export default function StudyEnded({ onDone }: { onDone: () => void }) {
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  })
  useEffect(() => {
    const t = window.setTimeout(() => doneRef.current(), 1600)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className={styles.wrap} onClick={onDone}>
      <ConnectedCheck title="공부를 종료하였습니다." />
    </div>
  )
}
