// 검색 색인 대상 장소 판정 (2026-10-26).
//
// 덴탈·보톡스는 2026-08-18 스팸 업데이트(scaled content / programmatic directory)
// 에서 노출 92% 를 잃었다. 칠라넬도 같은 "구글 지도 → 업체 페이지" 구조라서,
// 마사지·스파 가이드가 아닌 업체 페이지까지 색인에 내보내면 "아무거나 긁어 모은
// 디렉토리" 로 읽힌다. 2026-10-26 실측(사이트맵 3,389곳) 중 주제 밖:
//   업종 없음 436 (대부분 호텔·리조트), 네일·미용실·이발 164, 의료·재활 54,
//   성인(에로틱·소피·게이사우나) 91. 합쳐서 최근 클릭 43 중 ~6.
// 페이지는 그대로 열리고 목록·지도에도 남는다 — 색인 요청만 하지 않는다.
//
// place/[id]/page.tsx(robots)·sitemap.ts·PlaceExplore(링크) 가 전부 이 함수를 쓴다.
// 셋이 갈리면 "사이트맵엔 있는데 noindex" 모순이 생긴다.
import type { Place } from "./types";
import { isRelevantCategory } from "./categories";
import { NOT_INDEXED_TYPES } from "./index-types.ts";

export const INDEX_MIN_REVIEWS = 50;

// 2026-11-13: 사이트에 "보여주는" 장소의 하한. 색인(위 50)과 별개다.
// Cloudflare Workers(Free) 이전 때문: Worker 는 data/*.json(83MB)을 런타임에 못 읽어서
// 장소 페이지를 요청 시 렌더할 수 없다 → 전부 프리렌더(dynamicParams=false)해야 하고,
// Free 는 버전당 정적 파일 20,000개가 한도다. 리뷰 20+ = 5,482곳 × 3언어 = 16,446
// 페이지(+기타 ~500) 로 한도 안. 15 로 내리면 18,900 이라 수집이 조금만 늘어도 넘는다.
// 이 선 아래 장소는 데이터 로드 단계에서 빠져서 목록·지도·검색·비교 어디에도 링크가 없다.
// scripts/build-data.mjs 에 같은 값이 한 벌 더 있다 — 바꾸면 둘 다 바꿀 것.
export const DISPLAY_MIN_REVIEWS = 20;

// 2026-10-28: 구글 리뷰 수만 많고 우리가 읽은 리뷰가 거의 없는 곳(예: 코사무이
// 262곳 중 147곳이 수집 리뷰 5건 이하)은 페이지에 올릴 우리만의 집계가 없다.
// 별점·주소·구글 리뷰 몇 줄뿐이라 구글 지도를 옮겨 적은 얇은 페이지가 된다.
// 리뷰 분석(insights.analysed)이 20건 이상일 때만 색인 요청을 한다.
export const INDEX_MIN_ANALYSED = 20;



// 2026-11-27: 헤드스파는 마사지·스파 주제라 색인한다. 대부분은 이미 "Massage spa"·"Spa"
// 업종이라 통과하지만, 구글이 "Hair salon"·"Hairdresser" 로 분류한 헤드스파가 위
// 미용 제외에 걸려 있었다. 이름으로만 예외 — 네일·일반 미용실은 계속 제외(사용자 결정).
const HEAD_SPA_RE = /head\s*spa|เฮดสปา|เฮด\s*สปา|헤드\s*스파/i;
const HEAD_SPA_OK_TYPES = new Set(["Hair salon", "Hairdresser", "Barber shop"]);

function isHeadSpa(p: Place): boolean {
  return HEAD_SPA_OK_TYPES.has(p.primaryType ?? "") && HEAD_SPA_RE.test(p.name ?? "");
}

export function isIndexablePlace(p: Place): boolean {
  return (
    isRelevantCategory(p.primaryType) &&
    (!NOT_INDEXED_TYPES.has(p.primaryType ?? "") || isHeadSpa(p)) &&
    (p.reviewCount ?? 0) >= INDEX_MIN_REVIEWS &&
    (p.reviews?.length ?? 0) > 0 &&
    (p.insights?.analysed ?? 0) >= INDEX_MIN_ANALYSED
  );
}
