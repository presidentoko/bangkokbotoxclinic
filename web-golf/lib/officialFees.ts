// 골프장 공식 홈페이지·공식 게시물에서 직접 확인한 요금 (data/official_fees.json).
// 항목마다 출처 URL과 확인일이 있고, 없는 칸은 페이지에서 "확인 중"으로 남는다. 추정값은 넣지 않는다.
import raw from "@/data/official_fees.json";

export type OfficialItem = "캐디피" | "카트비" | "시즌별 요금" | "외국인 요금";
export type OfficialFee = { item: OfficialItem; value: string; sourceUrl: string; checkedDate: string };

const norm = (s: string) => s.toLowerCase().replace(/&amp;/g, "&").replace(/[^a-z0-9]+/g, "");
const MAP = new Map<string, OfficialFee[]>();
for (const r of raw as (OfficialFee & { course: string })[]) {
  const k = norm(r.course);
  MAP.set(k, [...(MAP.get(k) ?? []), r]);
}

export function officialFees(courseName: string): OfficialFee[] {
  return MAP.get(norm(courseName)) ?? [];
}
export function officialFee(courseName: string, item: OfficialItem): OfficialFee | undefined {
  return officialFees(courseName).find((f) => f.item === item);
}
