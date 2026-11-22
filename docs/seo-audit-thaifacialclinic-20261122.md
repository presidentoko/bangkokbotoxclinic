# thaifacialclinic.com SEO 감사 — 2026-11-22

범위: 라이브 sitemap.xml 112 URL 전수 크롤(전부 200) + 소스 `thaifacialclinic-portable/` (Cloudflare Workers).
증거 한계: GSC·순위 데이터 없음.

## 정상
- 112 URL 200, noindex 0, canonical 자기참조, 제목/설명 중복 0, alt 누락 0, H1 1개.

## 고친 것 (로컬, 미커밋·미배포)
1. twitter 카드가 홈 문구로 고정: 가이드·서비스·도시·about 등 40페이지 → layout 에서 card 만 남김.
2. og:title 이 홈 문구로 고정: 자체 openGraph 가 없는 페이지(about·contact·privacy·terms 등)가 layout openGraph 의 홈 제목을 상속
   (라이브 /en/about/ og:title = 홈 제목 확인) → layout openGraph 에서 title/description 제거.
3. 주소 아이콘 글리프(U+E0C8)+개행: 87페이지(JSON-LD 포함) → `lib/data.ts` loadClinics 에서 정리.
4. About/Contact 제목에 브랜드 두 번("— Thailand Hair Transplant Guide — Thailand Hair Transplant Guide") → 페이지 제목에서 브랜드 제거.
로컬 dev 검증 완료, tsc 통과.

## 남긴 것
- **apex 중복 호스트**: `thaifacialclinic.com` 이 www 로 안 가고 `/en/` 를 200 으로 서빙 중(canonical 은 www).
  소스 next.config.mjs 에 apex→www 리다이렉트가 이미 있음(2026-11-16) → 아직 배포가 안 된 것. 배포하면 해결.
- 루트 `/` → `/en/` 가 307(임시). 언어 협상이 아니라 항상 /en 이면 308 이 맞음 — 의도 확인 필요.
- 도메인은 facial 인데 내용은 모발이식. 브랜드 표기도 "Thailand Hair Transplant Guide" 와 "Thai Facial Clinic"(/en/guide/ og) 혼재.
- 클리닉 제목 53건 65자 초과.
