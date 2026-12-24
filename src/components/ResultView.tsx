import { useMemo } from 'react'
import type { Activity, Classification, StudySession } from '../types'
import ActivityTimeline from './ActivityTimeline'
import { formatHM, formatKoreanDuration } from '../utils/format'
import styles from './ResultView.module.css'

// 결과·상세 공통 뷰. 세션과 활동 로그를 받아 3-stat, 시간 축, 시간순, 프로그램별을 그린다.
// 히어로, 메모, 액션 같은 페이지별 고유 영역은 호출 측에서 이 컴포넌트 바깥에 둔다.

interface ResultViewProps {
  session: StudySession
  activities: Activity[]
}

// 노출 분류(UNKNOWN 제외, Demo 방침과 동일).
const VISIBLE: Classification[] = [
  'STUDY_ESTIMATED',
  'DISTRACTION_CANDIDATE',
  'BREAK',
]

// 분류 라벨. UNKNOWN도 타입 완전성 때문에 유지하되 UI에선 노출 안 됨.
const CLS_LABEL: Record<Classification, string> = {
  STUDY_ESTIMATED: '공부',
  DISTRACTION_CANDIDATE: '딴짓',
  BREAK: '휴식',
  UNKNOWN: '확인 필요',
}

// 색상도 ActivityTimeline과 같은 토큰으로 맞춘다.
const CLS_DOT: Record<Classification, string> = {
  STUDY_ESTIMATED: 'var(--cls-study)',
  DISTRACTION_CANDIDATE: 'var(--cls-distraction)',
  BREAK: 'var(--cls-break)',
  UNKNOWN: 'var(--cls-check)',
}

export default function ResultView({ session, activities }: ResultViewProps) {
  // 분류별 누적 초. effectiveClassification(사용자 override 반영된 최종값) 기준.
  const totals = useMemo(() => {
    const t: Record<Classification, number> = {
      STUDY_ESTIMATED: 0,
      DISTRACTION_CANDIDATE: 0,
      BREAK: 0,
      UNKNOWN: 0,
    }
    for (const a of activities) {
      t[a.effectiveClassification] += a.durationSeconds
    }
    return t
  }, [activities])

  // 공부 비율 분모 = 공부 + 딴짓 + 휴식 (Demo 공식, UNKNOWN 제외).
  const recorded =
    totals.STUDY_ESTIMATED + totals.DISTRACTION_CANDIDATE + totals.BREAK
  // 기록한 시간 = 공부 + 딴짓 (휴식 제외).
  const recordedExBreak =
    totals.STUDY_ESTIMATED + totals.DISTRACTION_CANDIDATE
  const studyRatio =
    recorded > 0
      ? Math.round((totals.STUDY_ESTIMATED / recorded) * 100)
      : 0

  // 시간 축 범위. 진행 중 세션이라 endedAt이 없으면 가장 늦은 활동 종료 시각을 쓴다.
  // Date.now를 쓰지 않아 렌더 purity를 유지한다.
  const rangeStart = new Date(session.startedAt).getTime()
  const rangeEnd = session.endedAt
    ? new Date(session.endedAt).getTime()
    : activities.length > 0
      ? Math.max(...activities.map((a) => new Date(a.endedAt).getTime()))
      : rangeStart

  // 시간순 기록: 시작 시각 오름차순.
  const sorted = useMemo(
    () =>
      [...activities].sort(
        (a, b) =>
          new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime(),
      ),
    [activities],
  )

  // 프로그램별 사용 시간: appName 기준 묶어 내림차순, 상위 10개.
  const byProgram = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of activities) {
      map.set(a.appName, (map.get(a.appName) ?? 0) + a.durationSeconds)
    }
    return [...map.entries()]
      .sort((x, y) => y[1] - x[1])
      .slice(0, 10)
  }, [activities])

  return (
    <div className={styles.view}>
      {/* 3-stat 요약 카드 */}
      <section className={styles.stats}>
        <div className={styles.card}>
          <div className={styles.cardLabel}>기록한 시간</div>
          <div className={styles.cardValue}>
            {formatKoreanDuration(recordedExBreak)}
          </div>
          <div className={styles.cardMeta}>휴식 제외</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>공부 비율</div>
          <div className={`${styles.cardValue} ${styles.valueGreen}`}>
            {studyRatio}%
          </div>
          <div className={styles.cardMeta}>휴식 포함 계산</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>공부 시간</div>
          <div className={styles.cardValue}>
            {formatKoreanDuration(totals.STUDY_ESTIMATED)}
          </div>
          <div className={styles.cardMeta}>
            딴짓 {formatKoreanDuration(totals.DISTRACTION_CANDIDATE)}
          </div>
        </div>
      </section>

      {/* 시간 축 바 + 양 끝 시각 라벨 + 범례 */}
      <section className={styles.section}>
        <h2 className={styles.h2}>시간 축</h2>
        <ActivityTimeline
          activities={activities}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
        />
        <div className={styles.rangeLabels}>
          <span>{formatHM(rangeStart)}</span>
          <span>{formatHM(rangeEnd)}</span>
        </div>
        <div className={styles.legend}>
          {VISIBLE.map((c) => (
            <span key={c} className={styles.legendItem}>
              <span
                className={styles.dot}
                style={{ background: CLS_DOT[c] }}
              />
              {CLS_LABEL[c]} {formatKoreanDuration(totals[c])}
            </span>
          ))}
        </div>
      </section>

      {/* 시간순 기록: 시작 시각, 점, 앱 이름, 분류와 길이 */}
      <section className={styles.section}>
        <h2 className={styles.h2}>시간순 기록</h2>
        {sorted.length === 0 ? (
          <p className={styles.empty}>기록이 없어요.</p>
        ) : (
          <ul className={styles.events}>
            {sorted.map((a) => (
              <li key={a.id} className={styles.event}>
                <span className={styles.eventTime}>
                  {formatHM(new Date(a.startedAt).getTime())}
                </span>
                <span
                  className={styles.eventDot}
                  style={{ background: CLS_DOT[a.effectiveClassification] }}
                />
                <span className={styles.eventBody}>
                  <span className={styles.eventName}>{a.appName}</span>
                  <span className={styles.eventMeta}>
                    {CLS_LABEL[a.effectiveClassification]} (
                    {formatKoreanDuration(a.durationSeconds)})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 프로그램(appName)별 사용 시간 */}
      <section className={styles.section}>
        <h2 className={styles.h2}>프로그램별 사용 시간</h2>
        {byProgram.length === 0 ? (
          <p className={styles.empty}>기록이 없어요.</p>
        ) : (
          <ul className={styles.programs}>
            {byProgram.map(([name, sec]) => (
              <li key={name} className={styles.programRow}>
                <span className={styles.programName}>{name}</span>
                <span className={styles.programTime}>
                  {formatKoreanDuration(sec)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
