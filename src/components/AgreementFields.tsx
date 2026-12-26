import styles from '../pages/auth.module.css'

// 가입에 꼭 필요한 동의(이용약관, 개인정보 수집·이용). 가입 화면과 소셜 가입 직후 화면이 함께 쓴다.
// 아래 문안은 실제 수집 항목을 바탕으로 한 초안이라, 서비스 전에 팀 검토가 필요하다.
export default function AgreementFields({
  terms,
  privacy,
  onTerms,
  onPrivacy,
}: {
  terms: boolean
  privacy: boolean
  onTerms: (v: boolean) => void
  onPrivacy: (v: boolean) => void
}) {
  return (
    <div className={styles.consent} role="group" aria-labelledby="agreement-title">
      <div id="agreement-title" className={styles.consentTitle}>
        약관 동의 <span className={styles.consentTag}>필수</span>
      </div>
      <label className={styles.consentRow}>
        <input type="checkbox" checked={terms} onChange={(e) => onTerms(e.target.checked)} />
        <span className={styles.consentName}>(필수) 이용약관에 동의해요</span>
      </label>
      <details className={styles.consentDesc}>
        <summary>이용약관 보기</summary>
        <p>
          공과사는 공부 시간과 프로그램 사용 기록을 남겨 공부 습관을 돌아보게 돕는 서비스예요.
          계정은 본인만 사용해야 하고, 다른 사람의 정보로 가입하거나 서비스 운영을 방해하면 이용이
          제한될 수 있어요. AI 판단 결과는 참고용이라 틀릴 수 있고, 직접 고칠 수 있어요. 언제든지
          탈퇴할 수 있어요.
        </p>
      </details>
      <label className={styles.consentRow}>
        <input type="checkbox" checked={privacy} onChange={(e) => onPrivacy(e.target.checked)} />
        <span className={styles.consentName}>(필수) 개인정보 수집·이용에 동의해요</span>
      </label>
      <details className={styles.consentDesc}>
        <summary>수집·이용 내용 보기</summary>
        <ul>
          <li>항목: 이메일, 이름, 비밀번호(소셜 가입은 프로필 사진 포함)</li>
          <li>이용 중 생성: 공부 기록, 프로그램 이름과 사용 시간, 연결한 기기 정보</li>
          <li>목적: 회원 식별과 로그인, 공부 기록과 분석 제공</li>
          <li>보관: 탈퇴할 때까지(기록 보관 기간을 정하면 그에 따라 삭제)</li>
          <li>동의를 거부할 수 있지만, 이 경우 가입할 수 없어요.</li>
        </ul>
      </details>
    </div>
  )
}
