# bangkokfillers.com SEO 감사 — 2026-11-22

범위: 라이브 sitemap.xml 4,270 URL 전수 크롤(전부 200) + 소스 `cosmetics/web/`.
증거 한계: GSC 데이터 없음.

## 정상
- 4,270 URL 200, noindex 0, canonical 자기참조 100%, 제목/설명 중복 0, alt 누락 0, H1 1개, 주소 글리프 해당 없음.

## 고친 것 (로컬, 미커밋·미배포)
1. **og:title·og:description·og:url·twitter 카드가 홈 값으로 고정** — 자체 openGraph 가 없는 113페이지
   (/th/{concern}/under-300 등 필터 페이지, about·quiz·check 등). 라이브 확인: /th/acne/under-300 의 og:title = 홈 슬로건.
   `app/[locale]/layout.tsx` 의 openGraph·twitter 에서 title/description/url 제거 → 페이지 title(템플릿 적용)로 채워짐.
   로컬 검증: /th/acne/under-300 og·twitter = 페이지 제목. tsc 통과.
   (로컬 `/th` 홈은 `@vercel/analytics` 미설치로 500 — 수정과 무관, 설치 안 함)

## 결정 필요
- **www → apex 가 307(임시)**. 308/301 이어야 함 — 호스팅(도메인 설정)에서 바꿀 것.
- **상품 제목 100~180자**(1,539 TH 상품 전부 65자 초과): "{상품} ดีไหม? {태국명} รีวิว Pantip + ส่วนผสม ฿{가격} | BangkokFillers".
  SERP 에서 대부분 잘림. 단, 제목 변경은 순위 대비 CTR 을 GSC 로 확인한 뒤에 할 것.
  또 모든 상품 제목이 "รีวิว Pantip"(Pantip 리뷰)를 약속 — Pantip 언급이 실제로 없는 상품에도 붙는지 확인 필요.
- 사이트맵에 lastmod 없음.
