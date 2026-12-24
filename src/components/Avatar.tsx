import { useState } from 'react'

/**
 * 프로필 원형: 소셜 로그인으로 가져온 사진이 있으면 사진을, 없거나 불러오지 못하면 닉네임의 첫 글자를 보여 준다.
 * 사진은 제공자(Google·카카오) 서버의 주소를 그대로 쓰므로 Referer를 보내지 않는다.
 */
export default function Avatar({
  nickname,
  url,
  className,
}: {
  nickname?: string
  url?: string | null
  className?: string
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = !!url && failedUrl !== url
  return (
    <span className={className} style={showImage ? { overflow: 'hidden' } : undefined}>
      {showImage ? (
        <img
          src={url}
          alt=""
          referrerPolicy="no-referrer"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          onError={() => setFailedUrl(url)}
        />
      ) : (
        nickname?.slice(0, 1)
      )}
    </span>
  )
}
