// 색인 요청을 할 클리닉 판정 (2026-11-08).
//
// 이 사이트들은 구글 지도 데이터를 같은 틀에 넣어 수천 페이지를 만드는 구조라
// 2026-08-18 스팸 업데이트(scaled content / programmatic directory)에서 노출을 잃었다.
// 후기가 적은 클리닉은 별점·주소·후기 몇 줄뿐이라 구글 지도를 옮겨 적은 얇은 페이지가 된다.
// 칠라넬(chillanel/lib/indexing.ts)은 같은 기준으로 정리한 뒤 노출이 늘었다.
//
// 페이지는 그대로 열리고 목록·검색에도 남는다 — 색인 요청(robots·사이트맵)만 하지 않는다.
// clinic/[id]·th/clinic/[id] 의 robots 와 사이트맵 3개가 전부 이 함수를 쓴다.
// 갈리면 "사이트맵엔 있는데 noindex" 모순이 생긴다(2026-08-14 감사).
//
// 기준: 구글 후기 50건 이상 AND 우리가 읽은 후기 20건 이상.
// 2026-11-08 실측 — 덴탈 1,826곳 중 989곳(54%), 보톡스 829곳 중 361곳(44%).
export const INDEX_MIN_TOTAL_REVIEWS = 50;
export const INDEX_MIN_ANALYSED = 20;

export function hasIndexableDepth(c: { total_reviews?: number | null; scraped_review_count?: number | null }): boolean {
  return (c.total_reviews ?? 0) >= INDEX_MIN_TOTAL_REVIEWS && (c.scraped_review_count ?? 0) >= INDEX_MIN_ANALYSED;
}
