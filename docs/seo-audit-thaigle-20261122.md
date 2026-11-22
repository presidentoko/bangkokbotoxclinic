# thaigle.com SEO 감사 — 2026-11-22

범위: 라이브 sitemap.xml 6,952 URL 전수 크롤(6건 연결 끊김, 나머지 200) + 소스 `web-thaigle/` (Cloudflare Workers, gg 계정).
GSC 데이터 없음(09-16·10-25 메모 참조).

## 정상
- apex→www 308, canonical 자기참조(takedown 제외), alt 누락 0, H1 1개, 설명 중복 사실상 0.

## 고친 것 (로컬, 미커밋·미배포)
1. **twitter 카드가 6,937페이지 전부 홈 문구** + 자체 openGraph 없는 페이지의 og:url 이 홈 → `app/layout.tsx` 에서 twitter title/description, openGraph url 제거.
2. **주소 아이콘 글리프(U+E0C8)+개행** — 식당 3,255장(JSON-LD streetAddress 포함) + 활동 425장 → `lib/data.ts`(식당), `lib/niches.ts`(활동) 에서 정리.
   niches 는 correctedCity 가 주소로 도시를 판정하므로 그 전에 정리.
3. `/takedown` 이 noindex 인데 사이트맵에 포함 → 사이트맵에서 제거.
로컬 dev 검증: 식당·활동 글리프 0, twitter = 페이지 제목, og:url 페이지별. tsc 통과.

## 남긴 것
- 가이드 제목 중복 18종/38 URL("Bangkok waterways (2026) — Bangkok Guide" ×3 등) — 같은 주제의 가이드가 여러 개. 통합 또는 제목 차별화 필요.
- 식당 3,282·활동 3,244 제목 65자 초과, 설명 165자 초과 각 3,283/2,998.
- 6 URL 연결 끊김(동시 6요청) — 일시적일 수 있음, 배포 후 재확인.
- 배포 경로: build → cf-export → wrangler(gg 계정).
