# bangkoktopclinic.com SEO 감사 — 2026-11-22

범위: 라이브 sitemap.xml 1,973 URL 전수 크롤(전부 200) + 소스 `helath check/web/`.
증거 한계: 이번엔 GSC 데이터 없음(2026-10-26 GSC 분석 메모 참조).

## 정상
- apex→www 308, `/`→`/en` 308. canonical 자기참조 100%, 주소 글리프 0, alt 누락 0, H1 1개.
- twitter 카드는 페이지별 값(제목 끝 "2026" 만 빠진 차이) — 다른 사이트의 "홈 값 고정" 버그 없음.

## 고친 것 (로컬, 미커밋·미배포)
1. `/en/privacy` 가 noindex 인데 사이트맵에 포함(사이트맵 내 유일한 noindex) → `app/sitemap.ts` 에서 제거. tsc 통과.

## 결정 필요
- **/for/ 언어 대상 페이지 4종 × 6 로케일 = 24 URL 이 제목·설명 동일**
  (japanese / arabic / korean / chinese-health-checkup-bangkok). 각 URL 은 자기 자신을 canonical 로 지정.
  선택지: 대상 언어 로케일 한 곳(+en)만 남기고 나머지는 canonical 또는 301로 정리.
  주의: 2026-10-23 에 비영어 로케일이 클릭 58% 라서 301 을 철회한 적이 있음 → 이 4종의 GSC 클릭을 확인한 뒤 결정할 것.
- 설명 165자 초과 약 630건(en 297, ar 153, th/hospital 121 등), 제목 65자 초과 약 940건.
- 중국어 /for 설명의 "比中国私立医院节省30–60%"(중국 사립병원보다 30–60% 절약)는 출처 미확인 수치 — 근거 확인 또는 삭제 권장.
