import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import styles from './Layout.module.css'

// 로그인 후 공통 화면 틀. 좌측 고정 사이드바 + 우측 콘텐츠.
// 콘텐츠는 각 페이지가 <Outlet />으로 채운다.
export default function Layout() {
  return (
    <div className={styles.shell}>
      <Sidebar />
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
