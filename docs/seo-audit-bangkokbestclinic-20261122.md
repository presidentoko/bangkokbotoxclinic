# bangkokbestclinic.com (덴탈) SEO 감사 — 2026-11-22

범위: 라이브 사이트맵 4종 2,209 URL 전수 크롤(전부 200) + 소스 `web-cf/` (Cloudflare Workers).
증거 한계: GSC·순위 데이터 없음. 크롤로 확인한 사실만 기록.

## 정상
- 2,209 URL 전부 200, noindex 0, canonical 자기참조 100%, 설명 중복 0, alt 누락 0, H1 1개.

## 고친 것 (로컬, 미커밋·미배포) — 보톡스 사이트와 같은 버그
1. twitter 메타가 홈 값으로 고정: 클리닉 EN 외 약 1,200페이지 → `app/layout.tsx` 에서 card 만 남김.
2. 주소의 구글맵 아이콘 글리프(U+E0C8)+개행: 클리닉 1,994페이지(EN·TH) JSON-LD·본문·설명 → `lib/data.ts` 에서 정리.
3. /th/clinic 설명 623/998 이 165자 초과·단어 중간 절단 → 160자 안 경계 절단.
로컬 dev 검증: 글리프 0, twitter 페이지별 값, TH 설명 148자. tsc 통과.

## 남긴 것
- TH 제목 중복 2쌍: `the-orange-dental-clinic-bang-yai` vs `-19a086`, `sunshine-dental-clinic-mueang-chiang-mai` vs `-b7c8a9`.
  같은 이름·같은 구의 두 리스팅. 실제 별개 지점인지 중복 리스팅인지 이름+좌표로 확인 필요.
- 클리닉 제목 1,057건 65자 초과(긴 태국어 상호).
- 홈 781KB, /ko/c 1.37MB HTML.
- 작업 트리에 이번 변경과 별개인 기존 미커밋 변경 20여 파일이 있음 → 배포 전 분리 필요.
