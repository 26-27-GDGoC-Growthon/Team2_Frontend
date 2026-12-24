import type { Device } from '../types'
import styles from './HelperPermissionNotice.module.css'

/**
 * Helper가 macOS 자동화 권한 문제로 Chrome 사이트를 읽지 못할 때 보여 주는 안내.
 * 이 상태에서는 YouTube 같은 사이트를 구분하지 못하고 Chrome 전체가 한 프로그램("Chrome")으로 기록된다.
 */
export default function HelperPermissionNotice({ device }: { device: Device | null | undefined }) {
  if (!device || device.siteReadStatus !== 'DENIED') return null
  return (
    <section className={styles.notice} role="alert" aria-label="Helper 권한 안내">
      <span className={styles.dot} aria-hidden="true" />
      <div>
        <div className={styles.title}>Helper가 Chrome 사이트를 읽지 못하고 있어요</div>
        <p className={styles.desc}>
          macOS가 Helper의 Chrome 제어를 막고 있어요. 이대로면 YouTube 같은 사이트를 구분하지 못하고
          Chrome 전체를 공부로 기록해요. <b>시스템 설정 › 개인정보 보호 및 보안 › 자동화</b>에서{' '}
          <b>GonggwasaHelper</b>의 <b>Google Chrome</b>을 켜 주세요. 켜면 잠시 뒤 자동으로 다시
          읽어요.
        </p>
      </div>
    </section>
  )
}
