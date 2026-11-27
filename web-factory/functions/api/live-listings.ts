// 승인돼 공개 중인 live:* 공급사의 최소 목록. 회사 검색창(components/FindMyCompany.tsx)이
// 정적 browse-index.json 에 이 목록을 합쳐서, 승인 직후에도 검색에 나오게 한다.
// 공개 정보만 내보낸다 (이름·지역). 연락처 이메일 등 _로 시작하는 필드는 절대 내보내지 않는다.

import type { ListingEnv, ListingRecord } from "../_lib/listings";

export const onRequestGet: PagesFunction<ListingEnv> = async (context) => {
  const kv = context.env.LISTINGS;
  const out: { id: string; name: string; city_label: string; district: string; dbd: boolean; live: true }[] = [];
  if (kv) {
    const list = await kv.list({ prefix: "live:", limit: 200 });
    for (const k of list.keys) {
      const raw = await kv.get(k.name);
      if (!raw) continue;
      try {
        const r = JSON.parse(raw) as ListingRecord;
        out.push({ id: r.id, name: r.name, city_label: r.city_label || "", district: "", dbd: false, live: true });
      } catch { /* 깨진 레코드는 건너뜀 */ }
    }
  }
  return new Response(JSON.stringify(out), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=60" },
  });
};
