#!/bin/sh
# 휴대폰 실기기 테스트용 HTTPS 터널(Cloudflare Quick Tunnel, 계정 불필요) 입니다. 테스트이므로, 완성되면 사용하지 않을 예정입니다.
# 1) 백엔드(8080)와 `npm run dev`(5173)를 먼저 실행해 두세요.(백엔드가 완성된 이후부터 의미있는 구현입니다.)
# 2) 이 스크립트를 실행하면 https://<임의>.trycloudflare.com 주소가 출력됩니다.
# 3) PC 브라우저도 그 주소로 연 뒤 로그인 -> 기기 연결 -> QR을 스캔하세요.(QR 촬영이 구현된 이후부터 의미있는 구현입니다.)
if ! command -v cloudflared >/dev/null 2>&1; then
  echo "cloudflared가 필요해요:  brew install cloudflared" >&2
  echo "(같은 Wi-Fi에서만 테스트한다면 터널 없이 'npm run dev:lan'을 쓸 수 있어요)" >&2
  exit 1
fi
exec cloudflared tunnel --url http://localhost:5173
