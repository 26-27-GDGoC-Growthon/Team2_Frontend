import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { updateNotificationSettings } from '../api/settings'
import AgreementFields from '../components/AgreementFields'
import AiConsentFields from '../components/AiConsentFields'
import AuthLayout from '../components/AuthLayout'
import { useConsentStore } from '../stores/consentStore'
import { afterLoginPath } from '../utils/afterLogin'
import styles from './auth.module.css'

// 소셜 로그인으로 처음 가입한 직후 한 번 거치는 AI 판단 동의 화면
// 동의하지 않아도 계속할 수 있다
export default function ConsentSetup() {
  const navigate = useNavigate()
  const resolve = useConsentStore((s) => s.resolve)
  const [programConsent, setProgramConsent] = useState(false)
  const [contentConsent, setContentConsent] = useState(false)
  const [terms, setTerms] = useState(false)
  const [privacy, setPrivacy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit() {
    setLoading(true)
    setError(null)
    try {
      await updateNotificationSettings({
        programCheckConsent: programConsent,
        contentCheckConsent: programConsent && contentConsent,
      })
      resolve()
      navigate(afterLoginPath(), { replace: true })
    } catch (e) {
      setError(`저장하지 못했어요. ${errorMessage(e)}`)
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="가입을 마무리해요"
      subtitle="공부 기록을 시작하기 전에, 동의 여부를 알려 주세요."
      footer={null}
    >
      <div className={styles.form}>
        {error && (
          <p className={styles.alert} role="alert">
            {error}
          </p>
        )}
        <AgreementFields
          terms={terms}
          privacy={privacy}
          onTerms={setTerms}
          onPrivacy={setPrivacy}
        />
        <AiConsentFields
          program={programConsent}
          content={contentConsent}
          onProgram={(v) => {
            setProgramConsent(v)
            if (!v) setContentConsent(false)
          }}
          onContent={setContentConsent}
        />
        <button
          className={styles.submit}
          disabled={loading || !terms || !privacy}
          style={{ marginTop: 24 }}
          onClick={() => void onSubmit()}
        >
          {loading && <span className={styles.spinner} aria-hidden="true" />}
          {loading
            ? '저장하는 중…'
            : programConsent
              ? '동의하고 시작하기'
              : 'AI 판단 없이 시작하기'}
        </button>
      </div>
    </AuthLayout>
  )
}
