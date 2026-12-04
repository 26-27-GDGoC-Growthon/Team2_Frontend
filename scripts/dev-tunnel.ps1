# 휴대폰 실기기 테스트용 HTTPS 터널 (Cloudflare Quick Tunnel)
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Write-Error "cloudflared가 필요해요:  winget install --id Cloudflare.cloudflared"
    exit 1
}
cloudflared tunnel --url http://localhost:5173
