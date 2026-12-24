import { Link } from 'react-router-dom'

// 다음 커밋에서 Helper 다운로드·페어링 코드·내 기기 목록 흐름을 채운다.
export default function DeviceConnect() {
  return (
    <div style={{ padding: 40 }}>
      <p>기기 연결 화면은 곧 추가됩니다.</p>
      <Link to="/dashboard">← 대시보드로</Link>
    </div>
  )
}
