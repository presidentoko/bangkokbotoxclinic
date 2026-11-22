# thailandpethub.com SEO 감사 — 2026-11-22

범위: 라이브 sitemap.xml 914 URL 전수 크롤(전부 200, sitemap-legacy.xml 은 의도된 옛 URL 이라 제외) + 소스 `web-petbkk/`.
배포 팀은 umma(별개 프로젝트). GSC 데이터 없음.

## 정상
- apex→www 308. 914 URL noindex 0, canonical 자기참조 100%, 제목/설명 중복 0, alt 누락 0.

## 고친 것 (로컬, 미커밋·미배포)
1. **twitter:title 이 사이트맵 914페이지 전부 홈 문구** — `app/layout.tsx` 의 twitter title/description 과
   openGraph title/description/url 제거(자체 openGraph 없는 페이지가 홈 og 를 상속하는 것도 함께 차단).
2. **병원 설명 599/817 이 165자 초과(최대 365자)** — 이름·평점 고정 + 면허번호(짧은 형태) → 영업시간 → 주소 순으로 180자 예산 안에서만 붙임.
   주소의 사설영역 글리프(1페이지) 제거.
로컬 dev 검증: BONDy 168자(면허·시간 포함), twitter/og = 페이지 제목. tsc 통과.

## 남긴 것
- 병원 이름 자체가 120자를 넘는 곳(예: Thonglor Praditmanutham)은 면허가 설명에 못 들어감 — 이름 정제(display name) 필요.
- 병원 제목 85건 65자 초과.
- 루트 layout 의 `alternates.canonical` 이 홈 URL — 자체 canonical 이 없는 새 페이지가 생기면 홈으로 canonical 됨(현재 사이트맵엔 해당 없음).
- 배포: petbkk 팀 토큰은 SAML 로 자주 만료됨 — 배포 직전 토큰 확인.
