import styles from '../pages/auth.module.css'

// 가입 화면과 소셜 가입 직후 동의 화면이 함께 쓰는 AI 판단 동의 입력
// (둘 다 선택, 기본은 꺼짐). 제목 판단은 이름 판단에 동의해야 선택할 수 있다
export default function AiConsentFields({
  program,
  content,
  onProgram,
  onContent,
  inSettings = false,
}: {
  program: boolean
  content: boolean
  onProgram: (v: boolean) => void
  onContent: (v: boolean) => void
  /** 설정 화면에서는 "나중에 설정에서 바꿀 수 있어요"를 빼고 보여 준다 */
  inSettings?: boolean
}) {
  const programConsent = program
  const contentConsent = content
  // 설정 화면에서는 체크박스 대신 오른쪽 토글로 보여 준다
  const rowClass = inSettings
    ? `${styles.consentRow} ${styles.switchRow}`
    : styles.consentRow
  return (
    <div
      className={styles.consent}
      role="group"
      aria-labelledby="consent-title"
    >
      <div id="consent-title" className={styles.consentTitle}>
        AI 판단 동의 <span className={styles.consentTag}>선택</span>
      </div>
      <p className={styles.consentLead}>
        AI가 지금 쓰는 프로그램이 공부인지 딴짓인지 판단해요. 동의하지 않으면
        딴짓이 기록되지 않고 모두 공부로 기록돼요.
        {!inSettings && ' 나중에 설정에서 바꿀 수 있어요.'}
      </p>
      <label className={rowClass}>
        <input
          type="checkbox"
          role={inSettings ? 'switch' : undefined}
          checked={programConsent}
          onChange={(e) => onProgram(e.target.checked)}
        />
        <span>
          <span className={styles.consentName}>프로그램 이름 판단</span>
          <span className={styles.consentDesc}>
            프로그램 이름(브라우저는 사이트)과 공부 유형만 보내요. 화면/입력/사용
            시간은 보내지 않고, 이름은 저장하지 않아요.
          </span>
        </span>
      </label>
      <label
        className={`${rowClass} ${programConsent ? '' : styles.consentOff}`}
      >
        <input
          type="checkbox"
          role={inSettings ? 'switch' : undefined}
          checked={programConsent && contentConsent}
          disabled={!programConsent}
          onChange={(e) => onContent(e.target.checked)}
        />
        <span>
          <span className={styles.consentName}>
            애매한 사이트의 페이지 제목 판단
          </span>
          <span className={styles.consentDesc}>
            이름만으로 공부인지 알 수 없는 사이트(예: YouTube, 커뮤니티)를 볼
            때만 그 페이지의 제목과 공부 목표를 보내요. 주소/시청 기록은 보내지
            않고 제목은 저장하지 않아요. 위 항목에 동의해야 선택할 수 있어요.
          </span>
        </span>
      </label>
    </div>
  )
}
