# chillanel.com SEO 감사 — 2026-11-22

범위: 라이브 sitemap.xml 2,672 URL 전수 크롤 + 소스 `chillanel/` (Cloudflare Workers, 마사지·스파 디렉터리).
GSC 데이터 없음.

## 정상
- noindex 0, canonical 자기참조(1건 예외), alt 누락 0, 주소 글리프 0, twitter 카드 페이지별 값.

## 고친 것 (로컬, 미커밋·미배포)
1. **apex 중복 호스트** — `chillanel.com/en` 이 200 으로 서빙(canonical 은 www). Worker 가 apex·www 둘 다 받음.
   `next.config.ts` 에 apex→www 308 추가. 로컬 검증: Host: chillanel.com → 308 www.
2. **장소 설명이 얇고 중복** — 인사이트 없는 곳은 "Rated 4.8 from 57 reviews." 한 줄(195건 70자 미만, 23종 중복).
   80자 미만이면 업소명+주소를 붙여 155자 안에서 쉼표 경계로 자름. 로컬 검증 151자. tsc 통과.

## 결정 필요 / 확인
- **동시 12요청에서 337 URL(12.6%)이 503** — 대부분 /en/place(CF 캐시 MISS 경로). 순차 재요청은 전부 200.
  Googlebot 크롤 중에도 503 이 나면 크롤 속도가 깎임. Worker CPU 한도/캐시 워밍 확인 필요(배포 후 GSC 크롤 통계의 5xx 비율로 확인).
- 제목 중복: Watchlist 가 en/th/ko 동일 제목, "HealthTime Massage" 2개 리스팅 — 중복 업소인지 이름+좌표로 확인.
- en 제목 342건 65자 초과.
