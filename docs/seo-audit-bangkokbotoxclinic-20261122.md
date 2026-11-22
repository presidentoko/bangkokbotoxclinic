# bangkokbotoxclinic.com SEO 감사 — 2026-11-22

범위: 라이브 `www.bangkokbotoxclinic.com` 사이트맵 4종 1,070 URL 전수 크롤(전부 200) + `web/` 소스.
증거 한계: Search Console·순위·트래픽 데이터는 이번 감사에 없음. 아래는 전부 크롤로 확인한 사실이며 순위 영향은 추정하지 않는다.

## 정상 확인된 것
- robots.txt: AI 검색 봇 허용, 학습/스크래핑 봇 차단, 사이트맵 선언 정상. apex → www 308.
- 1,070 URL 전부 200, noindex 0, canonical 자기참조 100%, 제목/설명 중복 0, 이미지 alt 누락 0, H1 1개.
- hreflang(en/th/x-default) 클러스터 상호참조 정상.
- JSON-LD: 클리닉 MedicalBusiness·FAQPage·Breadcrumb, 목록 ItemList 등 존재.

## 고친 것 (로컬, 미커밋·미배포)
1. **twitter 카드 메타가 홈 값으로 고정** — `app/layout.tsx` 에 twitter title/description/images 가 하드코딩돼 클리닉 EN 외 약 800페이지의
   `twitter:title/description/image` 가 전부 홈 값이었다. card 만 남겨 페이지 openGraph 에서 상속되게 함. 로컬 검증: /c/botox, /guide/*, /th/clinic/* 에서 페이지별 값 확인.
2. **주소에 구글맵 아이콘 글리프(U+E0C8)+개행** — `master_db` 주소 5,489건 중 5,482건. 클리닉 688페이지의 JSON-LD `streetAddress`·본문·메타 설명에 깨진 문자 노출.
   `lib/data.ts` loadMasterDb 에서 읽을 때 정리. 로컬 검증: 글리프 0, streetAddress 깨끗.
3. **/th/clinic 메타 설명** — 개행 포함 344/344, 144건이 165자 초과, 주소가 단어 중간에서 절단. 160자 안에서 쉼표/공백 경계로만 자르도록 수정.

## 남긴 것 (결정 필요 / 낮은 우선순위)
- 클리닉 제목 약 305건이 65자 초과(대부분 태국어 상호가 길어서). 잘려 보일 수 있으나 순위 신호는 아님.
- 홈 HTML 740KB(RSC 페이로드 포함), /ko/c 850KB. 전송 압축 후 크기는 미측정. 리팩터가 커서 이번엔 손대지 않음.
- /ko/c 설명 5건이 70자 미만.
- 소유자 정의 Markdown 프로필(`/sitemap.md`, 페이지별 `.md`)은 미구현(404). 요청되지 않아 보류.
- 근본 원인은 스크래퍼의 주소 저장 방식. 이번 수정은 읽는 쪽 방어이며 스크래퍼 쪽은 그대로.

## 배포 상태
커밋·배포 안 함. 작업 트리에는 이번 변경과 별개의 기존 미커밋 변경(예: layout.tsx 의 SiteFooter 분리)이 섞여 있다.
