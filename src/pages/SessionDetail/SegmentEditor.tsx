import { useState } from 'react'
import type { Activity, Classification } from '../../types'
import { hm, mins, range } from './helpers'
import { CHOICES, LABEL, type Scope } from './types'
import styles from '../SessionDetail.module.css'

interface Props {
  activity: Activity
  sameAppCount: number
  busy: boolean
  message: string | null
  onSave: (patch: {
    classification: Classification
    start: string
    end: string
    scope: Scope
  }) => void
}

// 구간 편집 사이드 패널. key={activity.id}로 바뀔 때마다 입력 상태를 초기화한다
export default function SegmentEditor({
  activity,
  sameAppCount,
  busy,
  message,
  onSave,
}: Props) {
  const [classification, setClassification] = useState<Classification>(
    activity.effectiveClassification,
  )
  const [start, setStart] = useState(hm(activity.startedAt))
  const [end, setEnd] = useState(hm(activity.endedAt))
  const [scope, setScope] = useState<Scope>('one')

  return (
    <aside className={styles.editor} aria-label="선택한 구간 편집">
      <div className={styles.editorHead}>
        <div className={styles.editorKicker}>선택한 구간 편집</div>
        <div className={styles.editorTitle}>
          <span className={styles.editorApp}>{activity.appName}</span>
          <span className={styles.editorDur}>
            {mins(activity.durationSeconds)}
          </span>
        </div>
        <div className={styles.editorRange}>{range(activity)}</div>
      </div>
      <div className={styles.editorBody}>
        <div>
          <div className={styles.fieldTitle} id="cls-title">
            어떤 활동이었나요?
          </div>
          <div
            className={styles.choices}
            role="radiogroup"
            aria-labelledby="cls-title"
          >
            {CHOICES.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={classification === c}
                className={`${styles.choice} ${classification === c ? styles.choiceOn : ''}`}
                onClick={() => setClassification(c)}
              >
                {LABEL[c]}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.times}>
          <label>
            <span className={styles.timeLabel}>시작 시간</span>
            <input
              className={styles.time}
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required
            />
          </label>
          <label>
            <span className={styles.timeLabel}>종료 시간</span>
            <input
              className={styles.time}
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              required
            />
          </label>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend
            className={styles.fieldTitle}
            style={{ marginBottom: 4 }}
          >
            분류 적용 범위
          </legend>
          <div className={styles.radios}>
            <label className={styles.radio}>
              <input
                type="radio"
                name="scope"
                checked={scope === 'one'}
                onChange={() => setScope('one')}
              />
              이 구간만
            </label>
            <label className={styles.radio}>
              <input
                type="radio"
                name="scope"
                checked={scope === 'app'}
                onChange={() => setScope('app')}
                disabled={sameAppCount < 2}
              />
              이번 공부의 모든 {activity.appName} 구간
              {sameAppCount > 1 ? ` (${sameAppCount}개)` : ''}
            </label>
          </div>
        </fieldset>
        <div className={styles.saveBox}>
          {message && (
            <p className={styles.msg} role="alert">
              {message}
            </p>
          )}
          <button
            className={styles.saveBtn}
            disabled={busy || !start || !end}
            onClick={() => onSave({ classification, start, end, scope })}
          >
            {busy ? '저장 중…' : '구간 변경사항 저장'}
          </button>
        </div>
      </div>
    </aside>
  )
}
