# bangkokfillers.com — Cloudflare 캐시

- Cloudflare 계정: **xiaomi@xx.gg** (네임서버 kip / demi), 플랜 Free
- Zone ID: `3c038be65743a76d46905b23785bab0b`
- 비밀번호는 여기 적지 않는다. 로그인은 사장님이 직접.

## 캐시 비우기 (대시보드)

dash.cloudflare.com → **bangkokfillers.com** → **Caching → Configuration → Purge Cache**
→ Custom Purge → URL 에 주소 입력 (예: `https://bangkokfillers.com/th`) → Purge.
전체를 비우려면 Purge Everything (잠깐 Vercel 로 요청이 몰림).

## 캐시 비우기 (API)

repo 루트 `.env` 의 `CLOUDFLARE_BF_TOKEN` (권한: Cache Purge, Cache Rules Edit, Zone Read).
토큰 값은 채팅·문서에 적지 않는다.

```bash
T=$(grep -E '^CLOUDFLARE_BF_TOKEN=' .env | cut -d= -f2- | tr -d '"\r ')
curl -s -X POST -H "Authorization: Bearer $T" -H "Content-Type: application/json" \
  --data '{"files":["https://bangkokfillers.com/th"]}' \
  https://api.cloudflare.com/client/v4/zones/3c038be65743a76d46905b23785bab0b/purge_cache
```

## 확인 방법

`/th` 응답의 `Age` 가 작고(새로 받음), HTML 이 부르는 `/_next/static/chunks/*.js` 가 전부 200 이어야 한다.
오래된 HTML 이 남으면 없는 청크를 불러 404 → 페이지 JS 전체(Vercel Analytics·애드센스·버튼)가 멈춘다.

## 2026-11-29 기록

- `/th` 가 20일 묵은 HTML(Age 1,733,140초)로 남아 청크 404 → 분석·광고 미작동.
- 원인: 캐시 규칙 "Serve HTML from edge" 의 Edge TTL 이 31일(2,678,400초) override.
  → 1일(86,400초)로 변경. 변경 전 규칙 백업: `docs/cf-cache-rules-backup-20261129.json`
- 배포 후에는 바뀐 페이지를 위 방법으로 비울 것.
